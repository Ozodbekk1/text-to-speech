import { BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  let dbService: DatabaseService;
  let authService: AuthService;
  let adminService: AdminService;

  beforeEach(() => {
    dbService = new DatabaseService();
    dbService.init(':memory:');
    authService = new AuthService(
      dbService,
      new JwtService({ secret: 'test-secret' }),
    );
    adminService = new AdminService(dbService);
  });

  afterEach(() => {
    dbService.onModuleDestroy();
  });

  it('updates a plan and preserves changes across plan re-seeding', () => {
    const updated = adminService.updatePlan('pro', {
      priceMonthlyCents: 2499,
      monthlyCharLimit: 300000,
      rpmLimit: 90,
      description: 'Updated Pro tier',
    });

    expect(updated).toBeDefined();
    expect(updated!.priceMonthlyCents).toBe(2499);
    expect(updated!.monthlyCharLimit).toBe(300000);
    expect(updated!.rpmLimit).toBe(90);

    // Simulate backend restart re-running seedPlans()
    (dbService as unknown as { seedPlans: () => void }).seedPlans();

    const afterRestart = adminService.listPlans().find((p) => p.id === 'pro');
    expect(afterRestart!.priceMonthlyCents).toBe(2499);
    expect(afterRestart!.monthlyCharLimit).toBe(300000);
    expect(afterRestart!.description).toBe('Updated Pro tier');
  });

  it('changes a user plan and blocks admin self-demotion/self-suspension', async () => {
    const reg = await authService.register({
      email: 'member@example.com',
      password: 'Password123!',
      name: 'Regular Member',
    });

    const changed = adminService.updateUser(reg.user.id, { planId: 'pro' });
    expect(changed.user.planId).toBe('pro');
    expect(changed.user.planName).toBe('Pro');

    const admin = dbService.connection
      .prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`)
      .get() as { id: string };

    expect(() =>
      adminService.updateUser(admin.id, { role: 'user' }, admin.id),
    ).toThrow(BadRequestException);

    expect(() =>
      adminService.updateUser(admin.id, { isActive: false }, admin.id),
    ).toThrow(BadRequestException);
  });

  it('filters transactions by user email or ID and excludes preview generations in stats', async () => {
    const admin = dbService.connection
      .prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`)
      .get() as { id: string };
    const reg = await authService.register({
      email: 'alice@voxforge.test',
      password: 'Password123!',
      name: 'Alice',
    });

    adminService.topUpUser(admin.id, reg.user.id, {
      amountUsd: 15,
      note: 'Test topup',
    });

    const byEmail = adminService.listTransactions({ userId: 'alice@voxforge' });
    expect(byEmail.total).toBe(1);
    expect(byEmail.transactions[0].userEmail).toBe('alice@voxforge.test');

    const byId = adminService.listTransactions({ userId: reg.user.id });
    expect(byId.total).toBe(1);

    dbService.connection
      .prepare(
        `INSERT INTO tts_generations (id, user_id, text_preview, char_count, tokens_used, source, voice, language, speed, filename, sample_rate, created_at)
         VALUES ('g1', ?, 'preview sample', 40, 80, 'preview', 'af_heart', 'en-us', 1.0, 'p.wav', 24000, ?)`,
      )
      .run(reg.user.id, new Date().toISOString());

    const stats = adminService.getDashboardStats();
    expect(stats.tts.totalGenerations).toBe(0);
  });

  it('enforces the $10,000 maximum wallet top-up limit', async () => {
    const admin = dbService.connection
      .prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`)
      .get() as { id: string };
    const reg = await authService.register({
      email: 'wallet-limit@voiceone.test',
      password: 'Password123!',
      name: 'Wallet Tester',
    });

    const ok = adminService.topUpUser(admin.id, reg.user.id, {
      amountUsd: 10000,
      note: 'Max allowed top-up',
    });
    expect(ok.balanceUsd).toBe(10000);

    expect(() =>
      adminService.topUpUser(admin.id, reg.user.id, {
        amountUsd: 10000.01,
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      adminService.topUpUser(admin.id, reg.user.id, {
        amountCents: 1_000_001,
      }),
    ).toThrow(BadRequestException);
  });
});
