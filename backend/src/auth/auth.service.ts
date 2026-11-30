import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomUUID } from 'crypto';
import {
  DatabaseService,
  PlanRecord,
  UserRecord,
} from '../database/database.service';
import { LoginDto, RegisterDto } from './auth.dto';
import { hashPassword, verifyPassword } from './password.util';

export interface AuthenticatedContext {
  user: Omit<UserRecord, 'password_hash'>;
  plan: PlanRecord;
  apiKeyId: string | null;
  authType: 'jwt' | 'api_key';
}

@Injectable()
export class AuthService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const db = this.dbService.connection;
    const email = dto.email.trim().toLowerCase();

    const existing = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(email) as { id: string } | undefined;
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const id = randomUUID();
    const now = new Date().toISOString();
    const periodStart = DatabaseService.currentMonthStartIso();
    const passwordHash = hashPassword(dto.password);

    db.prepare(
      `INSERT INTO users (id, email, name, password_hash, plan_id, period_start, chars_used, requests_used, created_at)
       VALUES (?, ?, ?, ?, 'free', ?, 0, 0, ?)`,
    ).run(id, email, dto.name.trim(), passwordHash, periodStart, now);

    const accessToken = await this.jwtService.signAsync({ sub: id, email });
    const profile = this.getUserWithPlan(id);

    return { accessToken, ...profile };
  }

  async login(dto: LoginDto) {
    const db = this.dbService.connection;
    const email = dto.email.trim().toLowerCase();

    const user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as UserRecord | undefined;

    if (!user || !verifyPassword(dto.password, user.password_hash)) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });
    const profile = this.getUserWithPlan(user.id);

    return { accessToken, ...profile };
  }

  getUserWithPlan(userId: string): {
    user: Omit<UserRecord, 'password_hash'>;
    plan: PlanRecord;
  } {
    const db = this.dbService.connection;
    let user = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(userId) as UserRecord | undefined;

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (!user.is_active) {
      throw new ForbiddenException('Your account has been suspended by an administrator.');
    }

    const currentMonth = DatabaseService.currentMonthStartIso();
    if (user.period_start < currentMonth) {
      db.prepare(
        'UPDATE users SET period_start = ?, chars_used = 0, requests_used = 0 WHERE id = ?',
      ).run(currentMonth, user.id);
      user = {
        ...user,
        period_start: currentMonth,
        chars_used: 0,
        requests_used: 0,
      };
    }

    const plan = db
      .prepare('SELECT * FROM plans WHERE id = ?')
      .get(user.plan_id) as unknown as PlanRecord;

    const { password_hash: _pw, ...safeUser } = user;
    return { user: safeUser, plan };
  }

  validateApiKey(rawKey: string): AuthenticatedContext {
    const keyHash = createHash('sha256').update(rawKey).digest('hex');
    const db = this.dbService.connection;

    const row = db
      .prepare(
        `SELECT id, user_id, revoked_at FROM api_keys WHERE key_hash = ?`,
      )
      .get(keyHash) as
      | { id: string; user_id: string; revoked_at: string | null }
      | undefined;

    if (!row || row.revoked_at) {
      throw new UnauthorizedException('Invalid or revoked API key.');
    }

    db.prepare('UPDATE api_keys SET last_used_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      row.id,
    );

    const { user, plan } = this.getUserWithPlan(row.user_id);
    return {
      user,
      plan,
      apiKeyId: row.id,
      authType: 'api_key',
    };
  }
}
