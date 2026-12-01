import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { AuthService } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';

interface ApiKeyRow {
  id: string;
  user_id: string;
  name: string;
  key_prefix: string;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

@Injectable()
export class ApiKeysService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly authService: AuthService,
  ) {}

  createKey(userId: string, name: string) {
    const db = this.dbService.connection;
    const { plan } = this.authService.getUserWithPlan(userId);

    const rawKey = `tts_live_${randomBytes(24).toString('base64url')}`;
    const keyHash = createHash('sha256').update(rawKey).digest('hex');
    const keyPrefix = rawKey.slice(0, 15);
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const trimmedName = name.trim();

    // Atomic check + insert to prevent concurrent requests bypassing max_api_keys
    db.exec('BEGIN IMMEDIATE');
    try {
      const activeCount = db
        .prepare(
          'SELECT COUNT(*) as cnt FROM api_keys WHERE user_id = ? AND revoked_at IS NULL',
        )
        .get(userId) as { cnt: number };

      if (activeCount.cnt >= plan.max_api_keys) {
        throw new ForbiddenException(
          `API key limit reached (${plan.max_api_keys} active keys on ${plan.name} plan). Upgrade your plan or revoke an unused key.`,
        );
      }

      db.prepare(
        `INSERT INTO api_keys (id, user_id, name, key_prefix, key_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(id, userId, trimmedName, keyPrefix, keyHash, createdAt);

      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // already rolled back
      }
      throw err;
    }

    return {
      id,
      name: trimmedName,
      keyPrefix,
      apiKey: rawKey,
      createdAt,
      warning: 'Store this API key securely. It will not be shown again.',
    };
  }

  listKeys(userId: string) {
    const rows = this.dbService.connection
      .prepare(
        `SELECT id, user_id, name, key_prefix, last_used_at, revoked_at, created_at
         FROM api_keys WHERE user_id = ? ORDER BY created_at DESC`,
      )
      .all(userId) as unknown as ApiKeyRow[];

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      keyPrefix: r.key_prefix,
      lastUsedAt: r.last_used_at,
      revokedAt: r.revoked_at,
      active: !r.revoked_at,
      createdAt: r.created_at,
    }));
  }

  revokeKey(userId: string, keyId: string) {
    const db = this.dbService.connection;
    const row = db
      .prepare('SELECT id, revoked_at FROM api_keys WHERE id = ? AND user_id = ?')
      .get(keyId, userId) as { id: string; revoked_at: string | null } | undefined;

    if (!row) {
      throw new NotFoundException(`API key "${keyId}" not found.`);
    }

    if (!row.revoked_at) {
      db.prepare('UPDATE api_keys SET revoked_at = ? WHERE id = ?').run(
        new Date().toISOString(),
        keyId,
      );
    }

    return { message: 'API key revoked.', id: keyId };
  }
}
