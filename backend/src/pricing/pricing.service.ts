import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AuthService } from '../auth/auth.service';
import {
  DatabaseService,
  PlanRecord,
  WalletTransactionRecord,
} from '../database/database.service';

@Injectable()
export class PricingService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly authService: AuthService,
  ) {}

  listPlans() {
    const rows = this.dbService.connection
      .prepare('SELECT * FROM plans ORDER BY price_monthly_cents ASC')
      .all() as unknown as PlanRecord[];

    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      priceMonthlyUsd: p.price_monthly_cents / 100,
      priceMonthlyCents: p.price_monthly_cents,
      monthlyCharLimit: p.monthly_char_limit,
      rpmLimit: p.rpm_limit,
      maxCharsPerRequest: p.max_chars_per_request,
      maxApiKeys: p.max_api_keys,
      features: JSON.parse(p.features_json) as string[],
    }));
  }

  getUsage(userId: string) {
    const { user, plan } = this.authService.getUserWithPlan(userId);
    const remainingChars = Math.max(0, plan.monthly_char_limit - user.chars_used);
    return {
      planId: plan.id,
      planName: plan.name,
      balanceCents: user.balance_cents,
      balanceUsd: Number((user.balance_cents / 100).toFixed(2)),
      periodStart: user.period_start,
      charsUsed: user.chars_used,
      monthlyCharLimit: plan.monthly_char_limit,
      remainingChars,
      requestsUsed: user.requests_used,
      rpmLimit: plan.rpm_limit,
      maxCharsPerRequest: plan.max_chars_per_request,
      percentUsed: Number(
        ((user.chars_used / plan.monthly_char_limit) * 100).toFixed(2),
      ),
    };
  }

  getMyTransactions(userId: string, limit = 50) {
    const rows = this.dbService.connection
      .prepare(
        `SELECT id, user_id, admin_id, type, amount_cents, balance_after_cents, note, created_at
         FROM wallet_transactions
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT ?`,
      )
      .all(userId, Math.min(100, Math.max(1, limit))) as unknown as WalletTransactionRecord[];

    return rows.map((tx) => ({
      id: tx.id,
      type: tx.type,
      amountCents: tx.amount_cents,
      amountUsd: Number((tx.amount_cents / 100).toFixed(2)),
      balanceAfterCents: tx.balance_after_cents,
      balanceAfterUsd: Number((tx.balance_after_cents / 100).toFixed(2)),
      note: tx.note,
      createdAt: tx.created_at,
    }));
  }

  subscribe(userId: string, planId: string) {
    const db = this.dbService.connection;
    const plan = db
      .prepare('SELECT * FROM plans WHERE id = ?')
      .get(planId) as unknown as PlanRecord | undefined;

    if (!plan) {
      throw new NotFoundException(`Plan "${planId}" not found.`);
    }

    const { user } = this.authService.getUserWithPlan(userId);

    if (user.plan_id === plan.id) {
      return {
        message: `You are already on the ${plan.name} plan.`,
        usage: this.getUsage(userId),
      };
    }

    if (plan.price_monthly_cents > 0) {
      if (user.balance_cents < plan.price_monthly_cents) {
        throw new HttpException(
          {
            statusCode: HttpStatus.PAYMENT_REQUIRED,
            error: 'Insufficient wallet balance',
            message: `Insufficient balance ($${(user.balance_cents / 100).toFixed(2)}) for ${plan.name} plan ($${(plan.price_monthly_cents / 100).toFixed(2)}). Please ask an admin to top up your balance.`,
            balanceCents: user.balance_cents,
            requiredCents: plan.price_monthly_cents,
          },
          HttpStatus.PAYMENT_REQUIRED,
        );
      }

      const newBalance = user.balance_cents - plan.price_monthly_cents;
      db.prepare(
        'UPDATE users SET balance_cents = ?, plan_id = ? WHERE id = ?',
      ).run(newBalance, plan.id, userId);

      db.prepare(
        `INSERT INTO wallet_transactions (id, user_id, admin_id, type, amount_cents, balance_after_cents, note, created_at)
         VALUES (?, ?, NULL, 'plan_purchase', ?, ?, ?, ?)`,
      ).run(
        randomUUID(),
        userId,
        -plan.price_monthly_cents,
        newBalance,
        `Subscribed to ${plan.name} plan`,
        new Date().toISOString(),
      );
    } else {
      db.prepare('UPDATE users SET plan_id = ? WHERE id = ?').run(plan.id, userId);
    }

    return {
      message: `Subscribed to ${plan.name} plan.`,
      usage: this.getUsage(userId),
    };
  }
}
