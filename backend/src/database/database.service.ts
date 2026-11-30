import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { hashPassword } from '../auth/password.util';

// Built-in Node.js SQLite (Node >= 22.5)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

export interface PlanRecord {
  id: string;
  name: string;
  description: string;
  price_monthly_cents: number;
  monthly_char_limit: number;
  rpm_limit: number;
  max_chars_per_request: number;
  max_api_keys: number;
  features_json: string;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: 'user' | 'admin';
  balance_cents: number;
  is_active: number;
  plan_id: string;
  period_start: string;
  chars_used: number;
  requests_used: number;
  created_at: string;
}

export interface WalletTransactionRecord {
  id: string;
  user_id: string;
  admin_id: string | null;
  type: 'topup' | 'debit' | 'plan_purchase' | 'refund';
  amount_cents: number;
  balance_after_cents: number;
  note: string | null;
  created_at: string;
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private db!: InstanceType<typeof DatabaseSync>;

  onModuleInit() {
    this.init();
  }

  onModuleDestroy() {
    if (this.db) {
      this.db.close();
    }
  }

  init(customPath?: string) {
    if (this.db) return;
    const dbPath =
      customPath ??
      process.env.DB_PATH ??
      path.resolve(process.cwd(), 'data', 'tts.db');

    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }

    this.db = new DatabaseSync(dbPath);
    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.createTables();
    this.migrateUsersTable();
    this.seedPlans();
    this.seedDefaultAdmin();
  }

  get connection() {
    if (!this.db) {
      this.init();
    }
    return this.db;
  }

  static currentMonthStartIso(): string {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  }

  private createTables() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        price_monthly_cents INTEGER NOT NULL,
        monthly_char_limit INTEGER NOT NULL,
        rpm_limit INTEGER NOT NULL,
        max_chars_per_request INTEGER NOT NULL,
        max_api_keys INTEGER NOT NULL,
        features_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        balance_cents INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        plan_id TEXT NOT NULL REFERENCES plans(id),
        period_start TEXT NOT NULL,
        chars_used INTEGER NOT NULL DEFAULT 0,
        requests_used INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS wallet_transactions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        type TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        balance_after_cents INTEGER NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        key_prefix TEXT NOT NULL,
        key_hash TEXT UNIQUE NOT NULL,
        last_used_at TEXT,
        revoked_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tts_generations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        api_key_id TEXT REFERENCES api_keys(id) ON DELETE SET NULL,
        text_preview TEXT NOT NULL,
        char_count INTEGER NOT NULL,
        voice TEXT NOT NULL,
        language TEXT NOT NULL,
        speed REAL NOT NULL,
        filename TEXT NOT NULL,
        sample_rate INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_id);
      CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
      CREATE INDEX IF NOT EXISTS idx_tts_generations_user ON tts_generations(user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(user_id, created_at DESC);
    `);
  }

  private migrateUsersTable() {
    const cols = this.db.prepare('PRAGMA table_info(users)').all() as Array<{
      name: string;
    }>;
    const names = new Set(cols.map((c) => c.name));
    if (!names.has('role')) {
      this.db.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';`);
    }
    if (!names.has('balance_cents')) {
      this.db.exec(`ALTER TABLE users ADD COLUMN balance_cents INTEGER NOT NULL DEFAULT 0;`);
    }
    if (!names.has('is_active')) {
      this.db.exec(`ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;`);
    }
  }

  private seedDefaultAdmin() {
    const existingAdmin = this.db
      .prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`)
      .get() as { id: string } | undefined;
    if (existingAdmin) return;

    const email = (process.env.ADMIN_EMAIL ?? 'admin@tts.local')
      .trim()
      .toLowerCase();
    const password = process.env.ADMIN_PASSWORD ?? 'Admin123!';
    const existingUser = this.db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(email) as { id: string } | undefined;

    if (existingUser) {
      this.db
        .prepare(`UPDATE users SET role = 'admin', plan_id = 'business' WHERE id = ?`)
        .run(existingUser.id);
      this.logger.log(`Promoted ${email} to admin.`);
      return;
    }

    const id = randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO users (id, email, name, password_hash, role, balance_cents, is_active, plan_id, period_start, chars_used, requests_used, created_at)
         VALUES (?, ?, 'Platform Admin', ?, 'admin', 0, 1, 'business', ?, 0, 0, ?)`,
      )
      .run(
        id,
        email,
        hashPassword(password),
        DatabaseService.currentMonthStartIso(),
        now,
      );
    this.logger.log(`Seeded default admin account (${email}).`);
  }

  private seedPlans() {
    const plans: PlanRecord[] = [
      {
        id: 'free',
        name: 'Free',
        description: 'For testing and hobby projects',
        price_monthly_cents: 0,
        monthly_char_limit: 10_000,
        rpm_limit: 10,
        max_chars_per_request: 1_000,
        max_api_keys: 2,
        features_json: JSON.stringify([
          '10,000 characters / month',
          '10 requests / minute',
          'Up to 2 developer API keys',
          'All 54 Kokoro ONNX voices',
        ]),
      },
      {
        id: 'pro',
        name: 'Pro',
        description: 'For creators and production apps',
        price_monthly_cents: 1900,
        monthly_char_limit: 250_000,
        rpm_limit: 60,
        max_chars_per_request: 5_000,
        max_api_keys: 10,
        features_json: JSON.stringify([
          '250,000 characters / month',
          '60 requests / minute',
          'Up to 10 developer API keys',
          'Priority synthesis & speed control',
        ]),
      },
      {
        id: 'business',
        name: 'Business',
        description: 'High-volume API access for teams',
        price_monthly_cents: 7900,
        monthly_char_limit: 2_000_000,
        rpm_limit: 300,
        max_chars_per_request: 15_000,
        max_api_keys: 50,
        features_json: JSON.stringify([
          '2,000,000 characters / month',
          '300 requests / minute',
          'Up to 50 developer API keys',
          'Commercial usage & dedicated SLA',
        ]),
      },
    ];

    const stmt = this.db.prepare(`
      INSERT INTO plans (
        id, name, description, price_monthly_cents,
        monthly_char_limit, rpm_limit, max_chars_per_request,
        max_api_keys, features_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        price_monthly_cents = excluded.price_monthly_cents,
        monthly_char_limit = excluded.monthly_char_limit,
        rpm_limit = excluded.rpm_limit,
        max_chars_per_request = excluded.max_chars_per_request,
        max_api_keys = excluded.max_api_keys,
        features_json = excluded.features_json
    `);

    for (const p of plans) {
      stmt.run(
        p.id,
        p.name,
        p.description,
        p.price_monthly_cents,
        p.monthly_char_limit,
        p.rpm_limit,
        p.max_chars_per_request,
        p.max_api_keys,
        p.features_json,
      );
    }
  }
}
