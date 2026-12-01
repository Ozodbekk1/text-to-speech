import {
  BadRequestException,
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
  UserRecord,
  WalletTransactionRecord,
} from '../database/database.service';

export type PlanSwitchMode = 'end_of_period' | 'immediate';
export type PlanChangeType = 'same' | 'upgrade' | 'downgrade';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class PricingService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly authService: AuthService,
  ) {}

  private describeSpeedTier(planId: string) {
    const id = planId.toLowerCase();
    if (id === 'business') {
      return {
        speedTier: 'turbo' as const,
        speedLabel: '3x Ultra Turbo',
        queuePriority: 'Dedicated Turbo Queue',
      };
    }
    if (id === 'pro') {
      return {
        speedTier: 'fast' as const,
        speedLabel: '2x Priority Fast',
        queuePriority: 'Priority Queue',
      };
    }
    return {
      speedTier: 'standard' as const,
      speedLabel: 'Standard Speed',
      queuePriority: 'Standard Queue',
    };
  }

  listPlans() {
    const rows = this.dbService.connection
      .prepare('SELECT * FROM plans ORDER BY price_monthly_cents ASC')
      .all() as unknown as PlanRecord[];

    return rows.map((p) => {
      const speed = this.describeSpeedTier(p.id);
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        priceMonthlyUsd: Number((p.price_monthly_cents / 100).toFixed(2)),
        priceMonthlyCents: p.price_monthly_cents,
        monthlyCharLimit: p.monthly_char_limit,
        rpmLimit: p.rpm_limit,
        maxCharsPerRequest: p.max_chars_per_request,
        maxApiKeys: p.max_api_keys,
        features: JSON.parse(p.features_json) as string[],
        ...speed,
      };
    });
  }

  getUsage(userId: string) {
    const { user, plan } = this.authService.getUserWithPlan(userId);
    const db = this.dbService.connection;
    const nowMs = Date.now();
    const isPaidCycle = plan.price_monthly_cents > 0;

    const cycleStartIso =
      isPaidCycle && user.plan_started_at
        ? user.plan_started_at
        : user.period_start;
    const cycleEndIso =
      isPaidCycle && user.plan_expires_at
        ? user.plan_expires_at
        : DatabaseService.nextMonthStartIso(new Date(nowMs));

    const startMs = new Date(cycleStartIso).getTime();
    const endMs = new Date(cycleEndIso).getTime();
    const totalMs = Math.max(MS_PER_DAY, endMs - startMs);
    const totalDaysInCycle = Math.max(1, Math.round(totalMs / MS_PER_DAY));
    const elapsedMs = Math.max(0, Math.min(totalMs, nowMs - startMs));
    const remainingMs = Math.max(0, endMs - nowMs);
    const daysElapsed = Math.max(
      1,
      Math.min(totalDaysInCycle, Math.ceil(elapsedMs / MS_PER_DAY) || 1),
    );
    const daysRemaining = Math.max(0, Math.ceil(remainingMs / MS_PER_DAY));
    const cyclePercentElapsed = Number(
      Math.min(100, Math.max(0, (elapsedMs / totalMs) * 100)).toFixed(1),
    );

    const remainingChars = Math.max(0, plan.monthly_char_limit - user.chars_used);
    const dailyAverageTokens = Math.round(user.chars_used / daysElapsed);
    const projectedMonthlyTokens = Math.round(
      (user.chars_used / daysElapsed) * totalDaysInCycle,
    );
    const estimatedDaysUntilExhausted =
      dailyAverageTokens > 0
        ? Math.max(0, Math.floor(remainingChars / dailyAverageTokens))
        : null;

    let pendingPlan: PlanRecord | undefined;
    if (user.pending_plan_id) {
      pendingPlan = db
        .prepare('SELECT * FROM plans WHERE id = ?')
        .get(user.pending_plan_id) as unknown as PlanRecord | undefined;
    }

    const nextBillingPlan = pendingPlan ?? plan;
    const nextBillingAmountCents = nextBillingPlan.price_monthly_cents;
    const willAutoRenew =
      nextBillingAmountCents > 0 &&
      user.balance_cents >= nextBillingAmountCents;

    const activeApiKeys = this.countActiveApiKeys(userId);
    const speed = this.describeSpeedTier(plan.id);

    return {
      planId: plan.id,
      planName: plan.name,
      ...speed,
      balanceCents: user.balance_cents,
      balanceUsd: Number((user.balance_cents / 100).toFixed(2)),
      periodStart: user.period_start,
      planStartedAt: cycleStartIso,
      planExpiresAt: cycleEndIso,
      isPaidCycle,
      daysElapsed,
      daysRemaining,
      totalDaysInCycle,
      cyclePercentElapsed,
      charsUsed: user.chars_used,
      monthlyCharLimit: plan.monthly_char_limit,
      remainingChars,
      dailyAverageTokens,
      projectedMonthlyTokens,
      estimatedDaysUntilExhausted,
      requestsUsed: user.requests_used,
      rpmLimit: plan.rpm_limit,
      maxCharsPerRequest: plan.max_chars_per_request,
      maxApiKeys: plan.max_api_keys,
      activeApiKeys,
      percentUsed: Number(
        Math.min(
          100,
          (user.chars_used / Math.max(1, plan.monthly_char_limit)) * 100,
        ).toFixed(2),
      ),
      pendingPlanId: pendingPlan?.id ?? null,
      pendingPlanName: pendingPlan?.name ?? null,
      nextBillingAmountCents,
      nextBillingAmountUsd: Number((nextBillingAmountCents / 100).toFixed(2)),
      willAutoRenew,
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
      .all(
        userId,
        Math.min(100, Math.max(1, limit)),
      ) as unknown as WalletTransactionRecord[];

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

  estimatePlanChange(
    userId: string,
    targetPlanId: string,
    requestedMode?: PlanSwitchMode,
  ) {
    const { user, plan: currentPlan } = this.authService.getUserWithPlan(userId);
    const db = this.dbService.connection;
    const targetPlan = db
      .prepare('SELECT * FROM plans WHERE id = ?')
      .get(targetPlanId) as unknown as PlanRecord | undefined;

    if (!targetPlan) {
      throw new NotFoundException(`Plan "${targetPlanId}" not found.`);
    }

    const activeApiKeys = this.countActiveApiKeys(userId);
    return this.computePlanChangeEstimate(
      user,
      currentPlan,
      targetPlan,
      activeApiKeys,
      requestedMode,
    );
  }

  cancelPendingPlan(userId: string) {
    const { user, plan } = this.authService.getUserWithPlan(userId);
    if (!user.pending_plan_id) {
      return {
        message: 'No scheduled plan change to cancel.',
        usage: this.getUsage(userId),
      };
    }

    this.dbService.connection
      .prepare('UPDATE users SET pending_plan_id = NULL WHERE id = ?')
      .run(userId);

    return {
      message: `Cancelled scheduled downgrade. You will remain on the ${plan.name} plan.`,
      usage: this.getUsage(userId),
    };
  }

  subscribe(
    userId: string,
    planId: string,
    requestedMode?: PlanSwitchMode,
  ) {
    const db = this.dbService.connection;
    const targetPlan = db
      .prepare('SELECT * FROM plans WHERE id = ?')
      .get(planId) as unknown as PlanRecord | undefined;

    if (!targetPlan) {
      throw new NotFoundException(`Plan "${planId}" not found.`);
    }

    // Ensure any expired billing cycle is settled first
    const { user: initialUser, plan: currentPlan } =
      this.authService.getUserWithPlan(userId);

    if (initialUser.plan_id === targetPlan.id) {
      if (initialUser.pending_plan_id) {
        db.prepare('UPDATE users SET pending_plan_id = NULL WHERE id = ?').run(
          userId,
        );
        return {
          message: `Cancelled scheduled downgrade. You will remain on the ${targetPlan.name} plan.`,
          scheduled: false,
          usage: this.getUsage(userId),
        };
      }
      return {
        message: `You are already on the ${targetPlan.name} plan.`,
        scheduled: false,
        usage: this.getUsage(userId),
      };
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const freshUser = db
        .prepare('SELECT * FROM users WHERE id = ?')
        .get(userId) as unknown as UserRecord | undefined;

      if (!freshUser) {
        throw new NotFoundException('User not found.');
      }

      const freshCurrentPlan = db
        .prepare('SELECT * FROM plans WHERE id = ?')
        .get(freshUser.plan_id) as unknown as PlanRecord;

      const activeApiKeys = this.countActiveApiKeys(userId);
      const estimate = this.computePlanChangeEstimate(
        freshUser,
        freshCurrentPlan,
        targetPlan,
        activeApiKeys,
        requestedMode,
      );

      // High -> Small scheduled downgrade at end of current paid month
      if (
        estimate.changeType === 'downgrade' &&
        estimate.effectiveMode === 'end_of_period'
      ) {
        db.prepare('UPDATE users SET pending_plan_id = ? WHERE id = ?').run(
          targetPlan.id,
          userId,
        );
        db.exec('COMMIT');

        const formattedDate = new Date(estimate.effectiveDate).toLocaleDateString(
          'en-US',
          { month: 'short', day: 'numeric', year: 'numeric' },
        );

        return {
          message: `Scheduled downgrade to ${targetPlan.name} plan starting ${formattedDate}. You keep ${freshCurrentPlan.name} until then.`,
          scheduled: true,
          effectiveDate: estimate.effectiveDate,
          usage: this.getUsage(userId),
        };
      }

      // Immediate downgrade: verify API key limit first
      if (
        estimate.changeType === 'downgrade' &&
        estimate.apiKeysOverLimit > 0
      ) {
        throw new BadRequestException(
          `You have ${estimate.activeApiKeys} active API keys, but ${targetPlan.name} allows up to ${targetPlan.max_api_keys}. Revoke ${estimate.apiKeysOverLimit} key(s) first, or schedule the downgrade for the end of the month.`,
        );
      }

      // Check balance if money is owed today
      if (estimate.amountDueCents > 0 && !estimate.hasSufficientBalance) {
        throw new HttpException(
          {
            statusCode: HttpStatus.PAYMENT_REQUIRED,
            error: 'Insufficient wallet balance',
            message: `Insufficient balance ($${(freshUser.balance_cents / 100).toFixed(2)}) for ${targetPlan.name} plan ($${(estimate.amountDueCents / 100).toFixed(2)} due today). Please ask an admin to top up your balance.`,
            balanceCents: freshUser.balance_cents,
            requiredCents: estimate.amountDueCents,
          },
          HttpStatus.PAYMENT_REQUIRED,
        );
      }

      const nowIso = new Date().toISOString();
      let newBalance = freshUser.balance_cents;

      if (estimate.refundCents > 0) {
        newBalance = freshUser.balance_cents + estimate.refundCents;
        db.prepare(
          `INSERT INTO wallet_transactions (id, user_id, admin_id, type, amount_cents, balance_after_cents, note, created_at)
           VALUES (?, ?, NULL, 'refund', ?, ?, ?, ?)`,
        ).run(
          randomUUID(),
          userId,
          estimate.refundCents,
          newBalance,
          `Prorated refund: switched from ${freshCurrentPlan.name} to ${targetPlan.name} (${estimate.daysRemaining}d remaining)`,
          nowIso,
        );
      } else if (estimate.amountDueCents > 0) {
        newBalance = freshUser.balance_cents - estimate.amountDueCents;
        const creditNote =
          estimate.prorationCreditCents > 0
            ? ` (includes $${(estimate.prorationCreditCents / 100).toFixed(2)} prorated ${freshCurrentPlan.name} credit)`
            : '';
        const actionVerb =
          estimate.changeType === 'upgrade' ? 'Upgraded to' : 'Switched to';

        db.prepare(
          `INSERT INTO wallet_transactions (id, user_id, admin_id, type, amount_cents, balance_after_cents, note, created_at)
           VALUES (?, ?, NULL, 'plan_purchase', ?, ?, ?, ?)`,
        ).run(
          randomUUID(),
          userId,
          -estimate.amountDueCents,
          newBalance,
          `${actionVerb} ${targetPlan.name} plan${creditNote}`,
          nowIso,
        );
      }

      if (targetPlan.price_monthly_cents > 0) {
        const expiresIso = DatabaseService.addOneMonthIso(nowIso);
        db.prepare(
          `UPDATE users
           SET balance_cents = ?,
               plan_id = ?,
               plan_started_at = ?,
               plan_expires_at = ?,
               pending_plan_id = NULL,
               period_start = ?,
               chars_used = 0,
               requests_used = 0
           WHERE id = ?`,
        ).run(newBalance, targetPlan.id, nowIso, expiresIso, nowIso, userId);
      } else {
        // Immediate switch to Free: keep current chars_used so downgrading to Free cannot reset free quota infinitely,
        // and align period_start to calendar month so next month's Free reset triggers cleanly.
        db.prepare(
          `UPDATE users
           SET balance_cents = ?,
               plan_id = ?,
               plan_started_at = NULL,
               plan_expires_at = NULL,
               pending_plan_id = NULL,
               period_start = ?
           WHERE id = ?`,
        ).run(
          newBalance,
          targetPlan.id,
          DatabaseService.currentMonthStartIso(),
          userId,
        );
      }

      db.exec('COMMIT');

      const refundMsg =
        estimate.refundCents > 0
          ? ` $${(estimate.refundCents / 100).toFixed(2)} prorated refund credited to your wallet.`
          : '';
      const creditMsg =
        estimate.prorationCreditCents > 0 && estimate.refundCents === 0
          ? ` Applied $${(estimate.prorationCreditCents / 100).toFixed(2)} prorated credit.`
          : '';

      return {
        message: `${estimate.changeType === 'upgrade' ? 'Upgraded' : 'Switched'} to ${targetPlan.name} plan.${refundMsg}${creditMsg}`,
        scheduled: false,
        effectiveDate: nowIso,
        amountDueCents: estimate.amountDueCents,
        refundCents: estimate.refundCents,
        usage: this.getUsage(userId),
      };
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // already rolled back
      }
      throw err;
    }
  }

  private computePlanChangeEstimate(
    user: Omit<UserRecord, 'password_hash'>,
    currentPlan: PlanRecord,
    targetPlan: PlanRecord,
    activeApiKeys: number,
    requestedMode?: PlanSwitchMode,
  ) {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    let changeType: PlanChangeType = 'same';
    if (targetPlan.id !== currentPlan.id) {
      const isHigher =
        targetPlan.price_monthly_cents > currentPlan.price_monthly_cents ||
        (targetPlan.price_monthly_cents === currentPlan.price_monthly_cents &&
          targetPlan.monthly_char_limit > currentPlan.monthly_char_limit);
      changeType = isHigher ? 'upgrade' : 'downgrade';
    }

    const hasActivePaidCycle =
      currentPlan.price_monthly_cents > 0 &&
      Boolean(user.plan_expires_at) &&
      new Date(user.plan_expires_at!).getTime() > nowMs;

    let remainingFraction = 0;
    let daysRemaining = 0;
    let totalDaysInCycle = 30;

    if (hasActivePaidCycle) {
      const startMs = new Date(
        user.plan_started_at ?? user.period_start,
      ).getTime();
      const endMs = new Date(user.plan_expires_at!).getTime();
      const totalMs = Math.max(MS_PER_DAY, endMs - startMs);
      const remainingMs = Math.max(0, endMs - nowMs);
      remainingFraction = Math.min(1, Math.max(0, remainingMs / totalMs));
      totalDaysInCycle = Math.max(1, Math.round(totalMs / MS_PER_DAY));
      daysRemaining = Math.max(0, Math.ceil(remainingMs / MS_PER_DAY));
    }

    const effectiveMode: PlanSwitchMode =
      changeType === 'downgrade' && hasActivePaidCycle
        ? requestedMode === 'immediate'
          ? 'immediate'
          : 'end_of_period'
        : 'immediate';

    const rawProrationCreditCents = hasActivePaidCycle
      ? Math.round(currentPlan.price_monthly_cents * remainingFraction)
      : 0;

    let prorationCreditCents = 0;
    let amountDueCents = 0;
    let refundCents = 0;
    let effectiveDate = nowIso;

    if (changeType === 'same') {
      amountDueCents = 0;
      refundCents = 0;
    } else if (effectiveMode === 'end_of_period' && user.plan_expires_at) {
      effectiveDate = user.plan_expires_at;
      amountDueCents = 0;
      refundCents = 0;
      prorationCreditCents = 0;
    } else if (changeType === 'upgrade') {
      prorationCreditCents = Math.min(
        rawProrationCreditCents,
        targetPlan.price_monthly_cents,
      );
      amountDueCents = Math.max(
        0,
        targetPlan.price_monthly_cents - prorationCreditCents,
      );
      refundCents = 0;
    } else {
      // Immediate downgrade
      prorationCreditCents = rawProrationCreditCents;
      const netCents = targetPlan.price_monthly_cents - prorationCreditCents;
      if (netCents < 0) {
        amountDueCents = 0;
        refundCents = Math.abs(netCents);
      } else {
        amountDueCents = netCents;
        refundCents = 0;
      }
    }

    const balanceAfterCents = user.balance_cents - amountDueCents + refundCents;
    const hasSufficientBalance = user.balance_cents >= amountDueCents;
    const apiKeysOverLimit = Math.max(0, activeApiKeys - targetPlan.max_api_keys);

    // Monthly audio capacity estimate (~900 spoken chars/min; 1x Flash, 2x Voiceone 2.3)
    const kokoroMinutesPerMonth = Math.max(
      1,
      Math.floor(targetPlan.monthly_char_limit / 900),
    );
    const omnivoiceMinutesPerMonth = Math.max(
      1,
      Math.floor(targetPlan.monthly_char_limit / (900 * 2)),
    );

    return {
      changeType,
      effectiveMode,
      effectiveDate,
      canScheduleEndOfPeriod: changeType === 'downgrade' && hasActivePaidCycle,
      daysRemaining,
      totalDaysInCycle,
      remainingPercent: Number((remainingFraction * 100).toFixed(1)),
      currentPlanId: currentPlan.id,
      currentPlanName: currentPlan.name,
      currentPriceMonthlyCents: currentPlan.price_monthly_cents,
      targetPlanId: targetPlan.id,
      targetPlanName: targetPlan.name,
      targetPriceMonthlyCents: targetPlan.price_monthly_cents,
      targetPriceMonthlyUsd: Number(
        (targetPlan.price_monthly_cents / 100).toFixed(2),
      ),
      prorationCreditCents,
      prorationCreditUsd: Number((prorationCreditCents / 100).toFixed(2)),
      amountDueCents,
      amountDueUsd: Number((amountDueCents / 100).toFixed(2)),
      refundCents,
      refundUsd: Number((refundCents / 100).toFixed(2)),
      currentBalanceCents: user.balance_cents,
      currentBalanceUsd: Number((user.balance_cents / 100).toFixed(2)),
      balanceAfterCents,
      balanceAfterUsd: Number((balanceAfterCents / 100).toFixed(2)),
      hasSufficientBalance,
      activeApiKeys,
      targetMaxApiKeys: targetPlan.max_api_keys,
      apiKeysOverLimit,
      nextCycleRenewalDate:
        targetPlan.price_monthly_cents > 0
          ? DatabaseService.addOneMonthIso(effectiveDate)
          : null,
      nextCyclePriceMonthlyCents: targetPlan.price_monthly_cents,
      nextCyclePriceMonthlyUsd: Number(
        (targetPlan.price_monthly_cents / 100).toFixed(2),
      ),
      monthlyAudioEstimate: {
        kokoroMinutes: kokoroMinutesPerMonth,
        omnivoiceMinutes: omnivoiceMinutesPerMonth,
      },
    };
  }

  private countActiveApiKeys(userId: string): number {
    const row = this.dbService.connection
      .prepare(
        `SELECT COUNT(*) as cnt FROM api_keys WHERE user_id = ? AND revoked_at IS NULL`,
      )
      .get(userId) as { cnt: number } | undefined;
    return row?.cnt ?? 0;
  }
}
