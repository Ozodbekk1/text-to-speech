import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  DatabaseService,
  PlanRecord,
  UserRecord,
} from '../database/database.service';
import { TopUpDto, UpdatePlanAdminDto, UpdateUserAdminDto } from './admin.dto';

@Injectable()
export class AdminService {
  constructor(private readonly dbService: DatabaseService) {}

  getDashboardStats() {
    const db = this.dbService.connection;

    const userStats = db
      .prepare(
        `SELECT
          COUNT(*) as totalUsers,
          SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as activeUsers,
          SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) as totalAdmins,
          COALESCE(SUM(balance_cents), 0) as totalUserBalanceCents
         FROM users`,
      )
      .get() as {
      totalUsers: number;
      activeUsers: number;
      totalAdmins: number;
      totalUserBalanceCents: number;
    };

    const planRows = db
      .prepare(
        `SELECT plan_id as planId, COUNT(*) as count FROM users GROUP BY plan_id`,
      )
      .all() as Array<{ planId: string; count: number }>;

    const genStats = db
      .prepare(
        `SELECT COUNT(*) as totalGenerations, COALESCE(SUM(char_count), 0) as totalCharsGenerated
         FROM tts_generations
         WHERE source != 'preview'`,
      )
      .get() as { totalGenerations: number; totalCharsGenerated: number };

    const txStats = db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN type = 'topup' THEN amount_cents ELSE 0 END), 0) as totalTopupCents,
          COALESCE(SUM(CASE WHEN type = 'plan_purchase' THEN ABS(amount_cents) ELSE 0 END), 0) as totalRevenueCents
         FROM wallet_transactions`,
      )
      .get() as { totalTopupCents: number; totalRevenueCents: number };

    const recentTransactions = this.listTransactions({ limit: 10, offset: 0 });

    return {
      users: {
        total: userStats.totalUsers ?? 0,
        active: userStats.activeUsers ?? 0,
        admins: userStats.totalAdmins ?? 0,
        byPlan: planRows,
      },
      tts: {
        totalGenerations: genStats.totalGenerations ?? 0,
        totalCharsGenerated: genStats.totalCharsGenerated ?? 0,
      },
      finance: {
        totalTopupCents: txStats.totalTopupCents ?? 0,
        totalTopupUsd: Number(((txStats.totalTopupCents ?? 0) / 100).toFixed(2)),
        totalRevenueCents: txStats.totalRevenueCents ?? 0,
        totalRevenueUsd: Number(((txStats.totalRevenueCents ?? 0) / 100).toFixed(2)),
        totalUserBalanceCents: userStats.totalUserBalanceCents ?? 0,
        totalUserBalanceUsd: Number(
          ((userStats.totalUserBalanceCents ?? 0) / 100).toFixed(2),
        ),
      },
      recentTransactions: recentTransactions.transactions,
    };
  }

  listUsers(query: {
    search?: string;
    planId?: string;
    limit?: number;
    offset?: number;
  }) {
    const db = this.dbService.connection;
    const limit = Math.min(100, Math.max(1, query.limit ?? 25));
    const offset = Math.max(0, query.offset ?? 0);

    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (query.search?.trim()) {
      conditions.push('(u.email LIKE ? OR u.name LIKE ?)');
      const term = `%${query.search.trim()}%`;
      params.push(term, term);
    }
    if (query.planId?.trim()) {
      conditions.push('u.plan_id = ?');
      params.push(query.planId.trim());
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const totalRow = db
      .prepare(`SELECT COUNT(*) as total FROM users u ${where}`)
      .get(...params) as { total: number };

    const rows = db
      .prepare(
        `SELECT
          u.id, u.email, u.name, u.role, u.balance_cents, u.is_active,
          u.plan_id, u.period_start, u.chars_used, u.requests_used, u.created_at,
          p.name as plan_name, p.monthly_char_limit,
          (SELECT COUNT(*) FROM api_keys k WHERE k.user_id = u.id AND k.revoked_at IS NULL) as active_api_keys
         FROM users u
         JOIN plans p ON p.id = u.plan_id
         ${where}
         ORDER BY u.created_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as Array<
      Omit<UserRecord, 'password_hash'> & {
        plan_name: string;
        monthly_char_limit: number;
        active_api_keys: number;
      }
    >;

    return {
      total: totalRow.total,
      limit,
      offset,
      users: rows.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        isActive: Boolean(u.is_active),
        balanceCents: u.balance_cents,
        balanceUsd: Number((u.balance_cents / 100).toFixed(2)),
        planId: u.plan_id,
        planName: u.plan_name,
        charsUsed: u.chars_used,
        monthlyCharLimit: u.monthly_char_limit,
        requestsUsed: u.requests_used,
        activeApiKeys: u.active_api_keys,
        periodStart: u.period_start,
        createdAt: u.created_at,
      })),
    };
  }

  getUserDetails(userId: string) {
    const db = this.dbService.connection;
    const user = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(userId) as unknown as UserRecord | undefined;

    if (!user) {
      throw new NotFoundException(`User "${userId}" not found.`);
    }

    const plan = db
      .prepare('SELECT * FROM plans WHERE id = ?')
      .get(user.plan_id) as unknown as PlanRecord;

    const apiKeys = db
      .prepare(
        `SELECT id, name, key_prefix, last_used_at, revoked_at, created_at
         FROM api_keys WHERE user_id = ? ORDER BY created_at DESC`,
      )
      .all(userId);

    const transactions = this.listTransactions({ userId, limit: 25, offset: 0 });
    const generations = this.listGenerations({ userId, limit: 25, offset: 0 });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        isActive: Boolean(user.is_active),
        balanceCents: user.balance_cents,
        balanceUsd: Number((user.balance_cents / 100).toFixed(2)),
        planId: user.plan_id,
        planName: plan.name,
        charsUsed: user.chars_used,
        monthlyCharLimit: plan.monthly_char_limit,
        requestsUsed: user.requests_used,
        periodStart: user.period_start,
        createdAt: user.created_at,
      },
      apiKeys,
      transactions: transactions.transactions,
      generations: generations.generations,
    };
  }

  topUpUser(adminId: string, userId: string, dto: TopUpDto) {
    const cents = this.resolveCents(dto);
    const db = this.dbService.connection;
    db.exec('BEGIN IMMEDIATE');
    try {
      const user = db
        .prepare('SELECT id, email, balance_cents FROM users WHERE id = ?')
        .get(userId) as
        | { id: string; email: string; balance_cents: number }
        | undefined;

      if (!user) {
        throw new NotFoundException(`User "${userId}" not found.`);
      }

      const newBalance = user.balance_cents + cents;
      const txId = randomUUID();
      const createdAt = new Date().toISOString();

      db.prepare('UPDATE users SET balance_cents = ? WHERE id = ?').run(
        newBalance,
        userId,
      );

      db.prepare(
        `INSERT INTO wallet_transactions (id, user_id, admin_id, type, amount_cents, balance_after_cents, note, created_at)
         VALUES (?, ?, ?, 'topup', ?, ?, ?, ?)`,
      ).run(
        txId,
        userId,
        adminId,
        cents,
        newBalance,
        dto.note?.trim() || 'Admin balance top-up',
        createdAt,
      );
      db.exec('COMMIT');

      return {
        message: `Topped up $${(cents / 100).toFixed(2)} for ${user.email}.`,
        userId,
        balanceCents: newBalance,
        balanceUsd: Number((newBalance / 100).toFixed(2)),
        transaction: {
          id: txId,
          type: 'topup',
          amountCents: cents,
          amountUsd: Number((cents / 100).toFixed(2)),
          balanceAfterCents: newBalance,
          note: dto.note?.trim() || 'Admin balance top-up',
          createdAt,
        },
      };
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }
  }

  debitUser(adminId: string, userId: string, dto: TopUpDto) {
    const cents = this.resolveCents(dto);
    const db = this.dbService.connection;
    db.exec('BEGIN IMMEDIATE');
    try {
      const user = db
        .prepare('SELECT id, email, balance_cents FROM users WHERE id = ?')
        .get(userId) as
        | { id: string; email: string; balance_cents: number }
        | undefined;

      if (!user) {
        throw new NotFoundException(`User "${userId}" not found.`);
      }
      if (user.balance_cents < cents) {
        throw new BadRequestException(
          `Cannot debit $${(cents / 100).toFixed(2)}; user balance is only $${(user.balance_cents / 100).toFixed(2)}.`,
        );
      }

      const newBalance = user.balance_cents - cents;
      const txId = randomUUID();
      const createdAt = new Date().toISOString();

      db.prepare('UPDATE users SET balance_cents = ? WHERE id = ?').run(
        newBalance,
        userId,
      );

      db.prepare(
        `INSERT INTO wallet_transactions (id, user_id, admin_id, type, amount_cents, balance_after_cents, note, created_at)
         VALUES (?, ?, ?, 'debit', ?, ?, ?, ?)`,
      ).run(
        txId,
        userId,
        adminId,
        -cents,
        newBalance,
        dto.note?.trim() || 'Admin balance adjustment',
        createdAt,
      );
      db.exec('COMMIT');

      return {
        message: `Debited $${(cents / 100).toFixed(2)} from ${user.email}.`,
        userId,
        balanceCents: newBalance,
        balanceUsd: Number((newBalance / 100).toFixed(2)),
        transactionId: txId,
      };
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }
  }

  updateUser(userId: string, dto: UpdateUserAdminDto, actingAdminId?: string) {
    const db = this.dbService.connection;
    const user = db
      .prepare('SELECT id, role, is_active FROM users WHERE id = ?')
      .get(userId) as { id: string; role: string; is_active: number } | undefined;

    if (!user) {
      throw new NotFoundException(`User "${userId}" not found.`);
    }

    if (actingAdminId && actingAdminId === userId) {
      if (dto.role !== undefined && dto.role !== 'admin') {
        throw new BadRequestException(
          'You cannot demote your own administrator account.',
        );
      }
      if (dto.isActive === false) {
        throw new BadRequestException(
          'You cannot suspend your own administrator account.',
        );
      }
    }

    if (dto.planId !== undefined) {
      const plan = db
        .prepare('SELECT id, price_monthly_cents FROM plans WHERE id = ?')
        .get(dto.planId) as { id: string; price_monthly_cents: number } | undefined;
      if (!plan) {
        throw new NotFoundException(`Plan "${dto.planId}" not found.`);
      }
      if (plan.price_monthly_cents > 0) {
        const nowIso = new Date().toISOString();
        const expiresIso = DatabaseService.addOneMonthIso(nowIso);
        db.prepare(
          `UPDATE users
           SET plan_id = ?, plan_started_at = ?, plan_expires_at = ?, pending_plan_id = NULL, period_start = ?
           WHERE id = ?`,
        ).run(dto.planId, nowIso, expiresIso, nowIso, userId);
      } else {
        db.prepare(
          `UPDATE users
           SET plan_id = ?, plan_started_at = NULL, plan_expires_at = NULL, pending_plan_id = NULL, period_start = ?
           WHERE id = ?`,
        ).run(dto.planId, DatabaseService.currentMonthStartIso(), userId);
      }
    }

    if (dto.role !== undefined) {
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(dto.role, userId);
    }

    if (dto.isActive !== undefined) {
      db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(
        dto.isActive ? 1 : 0,
        userId,
      );
    }

    if (dto.resetUsage) {
      db.prepare(
        'UPDATE users SET chars_used = 0, requests_used = 0 WHERE id = ?',
      ).run(userId);
    }

    return this.getUserDetails(userId);
  }

  listTransactions(query: {
    userId?: string;
    type?: string;
    limit?: number;
    offset?: number;
  }) {
    const db = this.dbService.connection;
    const limit = Math.min(100, Math.max(1, query.limit ?? 30));
    const offset = Math.max(0, query.offset ?? 0);

    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (query.userId?.trim()) {
      const term = query.userId.trim();
      conditions.push('(t.user_id = ? OR u.email LIKE ?)');
      params.push(term, `%${term}%`);
    }
    if (query.type) {
      conditions.push('t.type = ?');
      params.push(query.type);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const totalRow = db
      .prepare(
        `SELECT COUNT(*) as total
         FROM wallet_transactions t
         JOIN users u ON u.id = t.user_id
         ${where}`,
      )
      .get(...params) as { total: number };

    const rows = db
      .prepare(
        `SELECT
          t.id, t.user_id, u.email as user_email, t.admin_id,
          a.email as admin_email, t.type, t.amount_cents,
          t.balance_after_cents, t.note, t.created_at
         FROM wallet_transactions t
         JOIN users u ON u.id = t.user_id
         LEFT JOIN users a ON a.id = t.admin_id
         ${where}
         ORDER BY t.created_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as Array<{
      id: string;
      user_id: string;
      user_email: string;
      admin_id: string | null;
      admin_email: string | null;
      type: string;
      amount_cents: number;
      balance_after_cents: number;
      note: string | null;
      created_at: string;
    }>;

    return {
      total: totalRow.total,
      limit,
      offset,
      transactions: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        userEmail: r.user_email,
        adminId: r.admin_id,
        adminEmail: r.admin_email,
        type: r.type,
        amountCents: r.amount_cents,
        amountUsd: Number((r.amount_cents / 100).toFixed(2)),
        balanceAfterCents: r.balance_after_cents,
        balanceAfterUsd: Number((r.balance_after_cents / 100).toFixed(2)),
        note: r.note,
        createdAt: r.created_at,
      })),
    };
  }

  listPlans() {
    const rows = this.dbService.connection
      .prepare('SELECT * FROM plans ORDER BY price_monthly_cents ASC')
      .all() as unknown as PlanRecord[];

    return rows.map((p) => {
      const id = p.id.toLowerCase();
      const speed =
        id === 'business'
          ? {
              speedTier: 'turbo' as const,
              speedLabel: '3x Ultra Turbo',
              queuePriority: 'Dedicated Turbo Queue',
            }
          : id === 'pro'
            ? {
                speedTier: 'fast' as const,
                speedLabel: '2x Priority Fast',
                queuePriority: 'Priority Queue',
              }
            : {
                speedTier: 'standard' as const,
                speedLabel: 'Standard Speed',
                queuePriority: 'Standard Queue',
              };
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        priceMonthlyCents: p.price_monthly_cents,
        priceMonthlyUsd: Number((p.price_monthly_cents / 100).toFixed(2)),
        monthlyCharLimit: p.monthly_char_limit,
        rpmLimit: p.rpm_limit,
        maxCharsPerRequest: p.max_chars_per_request,
        maxApiKeys: p.max_api_keys,
        features: JSON.parse(p.features_json) as string[],
        ...speed,
      };
    });
  }

  updatePlan(planId: string, dto: UpdatePlanAdminDto) {
    const db = this.dbService.connection;
    const plan = db
      .prepare('SELECT * FROM plans WHERE id = ?')
      .get(planId) as unknown as PlanRecord | undefined;

    if (!plan) {
      throw new NotFoundException(`Plan "${planId}" not found.`);
    }

    const nextMonthlyLimit = dto.monthlyCharLimit ?? plan.monthly_char_limit;
    const nextMaxChars = dto.maxCharsPerRequest ?? plan.max_chars_per_request;
    if (nextMaxChars > nextMonthlyLimit) {
      throw new BadRequestException(
        `Per-request limit (${nextMaxChars}) cannot exceed monthly token limit (${nextMonthlyLimit}).`,
      );
    }

    db.prepare(
      `UPDATE plans SET
        description = ?,
        price_monthly_cents = ?,
        monthly_char_limit = ?,
        rpm_limit = ?,
        max_chars_per_request = ?,
        max_api_keys = ?,
        features_json = ?
       WHERE id = ?`,
    ).run(
      dto.description ?? plan.description,
      dto.priceMonthlyCents ?? plan.price_monthly_cents,
      dto.monthlyCharLimit ?? plan.monthly_char_limit,
      dto.rpmLimit ?? plan.rpm_limit,
      dto.maxCharsPerRequest ?? plan.max_chars_per_request,
      dto.maxApiKeys ?? plan.max_api_keys,
      dto.features ? JSON.stringify(dto.features) : plan.features_json,
      planId,
    );

    return this.listPlans().find((p) => p.id === planId);
  }

  listGenerations(query: {
    userId?: string;
    limit?: number;
    offset?: number;
  }) {
    const db = this.dbService.connection;
    const limit = Math.min(100, Math.max(1, query.limit ?? 30));
    const offset = Math.max(0, query.offset ?? 0);

    const trimmedUserFilter = query.userId?.trim();
    const where = trimmedUserFilter
      ? "WHERE (g.user_id = ? OR u.email LIKE ?) AND g.source != 'preview'"
      : "WHERE g.source != 'preview'";
    const params = trimmedUserFilter
      ? [trimmedUserFilter, `%${trimmedUserFilter}%`]
      : [];

    const totalRow = db
      .prepare(
        `SELECT COUNT(*) as total
         FROM tts_generations g
         JOIN users u ON u.id = g.user_id
         ${where}`,
      )
      .get(...params) as { total: number };

    const rows = db
      .prepare(
        `SELECT g.*, u.email as user_email
         FROM tts_generations g
         JOIN users u ON u.id = g.user_id
         ${where}
         ORDER BY g.created_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as Array<{
      id: string;
      user_id: string;
      user_email: string;
      text_preview: string;
      char_count: number;
      tokens_used: number;
      source: string;
      voice: string;
      language: string;
      speed: number;
      filename: string;
      sample_rate: number;
      created_at: string;
    }>;

    return {
      total: totalRow.total,
      limit,
      offset,
      generations: rows.map((g) => ({
        id: g.id,
        userId: g.user_id,
        userEmail: g.user_email,
        textPreview: g.text_preview,
        charCount: g.char_count,
        tokensUsed: g.tokens_used || g.char_count,
        source: g.source || 'studio',
        voice: g.voice,
        language: g.language,
        speed: g.speed,
        filename: g.filename,
        sampleRate: g.sample_rate,
        audioUrl: `/tts/audio/${encodeURIComponent(g.filename)}`,
        createdAt: g.created_at,
      })),
    };
  }

  private resolveCents(dto: TopUpDto): number {
    const MAX_CENTS = 1_000_000; // $10,000.00 max per transaction
    let cents: number;
    if (dto.amountCents !== undefined) {
      if (!Number.isInteger(dto.amountCents)) {
        throw new BadRequestException('"amountCents" must be an integer.');
      }
      cents = dto.amountCents;
    } else if (dto.amountUsd !== undefined) {
      if (!Number.isFinite(dto.amountUsd)) {
        throw new BadRequestException('"amountUsd" must be a finite number.');
      }
      cents = Math.round(dto.amountUsd * 100);
    } else {
      throw new BadRequestException(
        'Provide either "amountUsd" or "amountCents".',
      );
    }

    if (cents < 1) {
      throw new BadRequestException('Amount must be at least $0.01.');
    }
    if (cents > MAX_CENTS) {
      throw new BadRequestException(
        'Maximum wallet transaction amount is $10,000.00.',
      );
    }
    return cents;
  }
}
