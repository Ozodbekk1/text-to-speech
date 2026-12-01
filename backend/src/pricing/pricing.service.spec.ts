import { BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import { AuthService } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { PricingService } from './pricing.service';

describe('PricingService (Monthly Estimation & High-to-Small Plan Changes)', () => {
  let dbService: DatabaseService;
  let authService: AuthService;
  let pricingService: PricingService;

  beforeEach(() => {
    dbService = new DatabaseService();
    dbService.init(':memory:');
    authService = new AuthService(
      dbService,
      new JwtService({ secret: 'test-secret' }),
    );
    pricingService = new PricingService(dbService, authService);
  });

  afterEach(() => {
    dbService.onModuleDestroy();
  });

  async function createFundedUser(balanceCents: number) {
    const reg = await authService.register({
      email: `user-${randomUUID().slice(0, 8)}@example.com`,
      password: 'Password123!',
      name: 'Plan Tester',
    });
    dbService.connection
      .prepare('UPDATE users SET balance_cents = ? WHERE id = ?')
      .run(balanceCents, reg.user.id);
    return reg.user.id;
  }

  it('computes monthly forecast metrics (daily rate, projected monthly tokens, days left)', async () => {
    const userId = await createFundedUser(10_000);
    // Start Pro plan ~10 days ago (with 1-minute buffer against ms boundary) and 20 days remaining
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000 + 60_000).toISOString();
    const inTwentyDays = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000 - 60_000).toISOString();
    dbService.connection
      .prepare(
        `UPDATE users
         SET plan_id = 'pro', plan_started_at = ?, plan_expires_at = ?, chars_used = 50000
         WHERE id = ?`,
      )
      .run(tenDaysAgo, inTwentyDays, userId);

    const usage = pricingService.getUsage(userId);
    expect(usage.isPaidCycle).toBe(true);
    expect(usage.totalDaysInCycle).toBe(30);
    expect(usage.daysElapsed).toBe(10);
    expect(usage.daysRemaining).toBe(20);
    expect(usage.dailyAverageTokens).toBe(5000);
    expect(usage.projectedMonthlyTokens).toBe(150_000);
    expect(usage.estimatedDaysUntilExhausted).toBe(50);
    expect(usage.willAutoRenew).toBe(true);
  });

  it('applies prorated credit when upgrading mid-month from Pro to Business', async () => {
    const userId = await createFundedUser(10_000); // $100.00
    const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();
    const inFifteenDays = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    dbService.connection
      .prepare(
        `UPDATE users
         SET plan_id = 'pro', plan_started_at = ?, plan_expires_at = ?
         WHERE id = ?`,
      )
      .run(fifteenDaysAgo, inFifteenDays, userId);

    const estimate = pricingService.estimatePlanChange(userId, 'business');
    expect(estimate.changeType).toBe('upgrade');
    expect(estimate.effectiveMode).toBe('immediate');
    // ~50% of $19.00 Pro plan = ~$9.50 credit -> ~$69.50 due instead of $79.00
    expect(estimate.prorationCreditCents).toBeGreaterThanOrEqual(940);
    expect(estimate.prorationCreditCents).toBeLessThanOrEqual(960);
    expect(estimate.amountDueCents).toBe(7900 - estimate.prorationCreditCents);

    const sub = pricingService.subscribe(userId, 'business');
    expect(sub.scheduled).toBe(false);
    expect(sub.usage.planId).toBe('business');
    expect(sub.usage.balanceCents).toBe(10_000 - estimate.amountDueCents);
  });

  it('schedules high-to-small downgrade at end of month by default ($0 today) and settles automatically at expiry', async () => {
    const userId = await createFundedUser(5_000); // $50.00
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    const inTwentyDays = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
    dbService.connection
      .prepare(
        `UPDATE users
         SET plan_id = 'business', plan_started_at = ?, plan_expires_at = ?
         WHERE id = ?`,
      )
      .run(tenDaysAgo, inTwentyDays, userId);

    const estimate = pricingService.estimatePlanChange(userId, 'pro');
    expect(estimate.changeType).toBe('downgrade');
    expect(estimate.effectiveMode).toBe('end_of_period');
    expect(estimate.amountDueCents).toBe(0);
    expect(estimate.refundCents).toBe(0);

    // Schedule downgrade Business -> Pro
    const scheduled = pricingService.subscribe(userId, 'pro', 'end_of_period');
    expect(scheduled.scheduled).toBe(true);
    expect(scheduled.usage.planId).toBe('business'); // Still Business!
    expect(scheduled.usage.pendingPlanId).toBe('pro');
    expect(scheduled.usage.balanceCents).toBe(5_000); // No charge today
    expect(scheduled.usage.nextBillingAmountCents).toBe(1900);

    // Cancel scheduled downgrade and reschedule it
    const cancelled = pricingService.cancelPendingPlan(userId);
    expect(cancelled.usage.pendingPlanId).toBeNull();

    pricingService.subscribe(userId, 'pro', 'end_of_period');

    // Simulate end of month reached
    const pastExpiry = new Date(Date.now() - 1000).toISOString();
    dbService.connection
      .prepare('UPDATE users SET plan_expires_at = ?, chars_used = 900000 WHERE id = ?')
      .run(pastExpiry, userId);

    // Next usage check settles the cycle automatically -> Pro ($19 deducted, usage reset)
    const afterExpiry = pricingService.getUsage(userId);
    expect(afterExpiry.planId).toBe('pro');
    expect(afterExpiry.pendingPlanId).toBeNull();
    expect(afterExpiry.balanceCents).toBe(5_000 - 1900);
    expect(afterExpiry.charsUsed).toBe(0);
  });

  it('supports immediate high-to-small downgrade with prorated wallet refund and blocks when API keys exceed target limit', async () => {
    const userId = await createFundedUser(1_000); // $10.00
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
    const inTwentyFiveDays = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString();
    dbService.connection
      .prepare(
        `UPDATE users
         SET plan_id = 'business', plan_started_at = ?, plan_expires_at = ?
         WHERE id = ?`,
      )
      .run(fiveDaysAgo, inTwentyFiveDays, userId);

    // Add 2 active API keys (Free allows only 1)
    for (let i = 0; i < 2; i++) {
      dbService.connection
        .prepare(
          `INSERT INTO api_keys (id, user_id, name, key_prefix, key_hash, created_at)
           VALUES (?, ?, ?, 'tts_live_', ?, ?)`,
        )
        .run(randomUUID(), userId, `Key ${i}`, randomUUID(), new Date().toISOString());
    }

    // Immediate downgrade to Free should be blocked by API key limit
    expect(() =>
      pricingService.subscribe(userId, 'free', 'immediate'),
    ).toThrow(BadRequestException);

    // Immediate downgrade to Pro (allows 10 keys) succeeds with prorated refund!
    const est = pricingService.estimatePlanChange(userId, 'pro', 'immediate');
    expect(est.changeType).toBe('downgrade');
    expect(est.effectiveMode).toBe('immediate');
    // ~25/30 of $79.00 (~$65.83) - $19.00 Pro = ~$46.83 refund
    expect(est.refundCents).toBeGreaterThan(4500);
    expect(est.amountDueCents).toBe(0);

    const switched = pricingService.subscribe(userId, 'pro', 'immediate');
    expect(switched.scheduled).toBe(false);
    expect(switched.usage.planId).toBe('pro');
    expect(switched.usage.balanceCents).toBe(1_000 + est.refundCents);

    const txs = pricingService.getMyTransactions(userId, 10);
    expect(txs[0].type).toBe('refund');
    expect(txs[0].amountCents).toBe(est.refundCents);
  });

  it('reverts expired paid plan to Free when wallet balance is insufficient for renewal', async () => {
    const userId = await createFundedUser(500); // Only $5.00 (< $19.00 Pro)
    const pastStart = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString();
    const pastEnd = new Date(Date.now() - 1000).toISOString();
    dbService.connection
      .prepare(
        `UPDATE users
         SET plan_id = 'pro', plan_started_at = ?, plan_expires_at = ?, chars_used = 100000
         WHERE id = ?`,
      )
      .run(pastStart, pastEnd, userId);

    const usage = pricingService.getUsage(userId);
    expect(usage.planId).toBe('free');
    expect(usage.isPaidCycle).toBe(false);
    expect(usage.charsUsed).toBe(0);
    expect(usage.balanceCents).toBe(500); // Unchanged
  });
});
