import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { TtsService } from './../src/tts/tts.service';

describe('TTS SaaS + Admin Backend (e2e)', () => {
  let app: INestApplication<App>;
  let accessToken = '';
  let adminToken = '';
  let userId = '';
  let apiKey = '';
  let apiKeyId = '';

  beforeAll(async () => {
    process.env.DB_PATH = ':memory:';
    process.env.SKIP_TTS_WORKER = 'true';
    process.env.ADMIN_EMAIL = 'admin@tts.local';
    process.env.ADMIN_PASSWORD = 'Admin123!';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const ttsService = moduleFixture.get(TtsService);
    jest
      .spyOn(ttsService as any, 'runWorkerSynthesis')
      .mockImplementation(async () => ({
        filename: 'mock_test.wav',
        filePath: '/tmp/mock_test.wav',
        sampleRate: 24000,
        audioUrl: '/tts/audio/mock_test.wav',
      }));

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /pricing/plans returns 3 pricing tiers', async () => {
    const res = await request(app.getHttpServer())
      .get('/pricing/plans')
      .expect(200);
    expect(res.body.plans).toHaveLength(3);
  });

  it('POST /auth/register creates user on Free plan with $0 balance', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'dev@example.com',
        password: 'Password123!',
        name: 'Dev User',
      })
      .expect(201);

    accessToken = res.body.accessToken;
    userId = res.body.user.id;
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.balance_cents).toBe(0);
    expect(res.body.plan.id).toBe('free');
  });

  it('Regular user cannot access /admin/* (403) or subscribe to Pro with $0 (402)', async () => {
    await request(app.getHttpServer())
      .get('/admin/stats')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/billing/subscribe')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ planId: 'pro' })
      .expect(402);
  });

  it('Admin can login, list users, and top up user wallet ($25.00)', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@tts.local', password: 'Admin123!' })
      .expect(201);

    adminToken = loginRes.body.accessToken;
    expect(loginRes.body.user.role).toBe('admin');

    const usersRes = await request(app.getHttpServer())
      .get('/admin/users?search=dev@example.com')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(usersRes.body.total).toBe(1);

    const topupRes = await request(app.getHttpServer())
      .post(`/admin/users/${userId}/topup`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amountUsd: 25, note: 'Initial credit' })
      .expect(201);

    expect(topupRes.body.balanceCents).toBe(2500);
    expect(topupRes.body.balanceUsd).toBe(25);
  });

  it('User can now subscribe to Pro ($19.00) using topped-up balance', async () => {
    const res = await request(app.getHttpServer())
      .post('/billing/subscribe')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ planId: 'pro' })
      .expect(201);

    expect(res.body.usage.planId).toBe('pro');
    expect(res.body.usage.balanceCents).toBe(600);
    expect(res.body.usage.monthlyCharLimit).toBe(250000);
  });

  it('User can view wallet transactions and create/use/revoke API keys', async () => {
    const txRes = await request(app.getHttpServer())
      .get('/billing/transactions')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(txRes.body.transactions).toHaveLength(2);

    const k1 = await request(app.getHttpServer())
      .post('/api-keys')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Primary App' })
      .expect(201);
    apiKey = k1.body.apiKey;
    apiKeyId = k1.body.id;

    const ttsRes = await request(app.getHttpServer())
      .post('/v1/tts')
      .set('x-api-key', apiKey)
      .send({ text: 'Hello developer API!', voice: 'af_heart' })
      .expect(201);
    expect(ttsRes.body.charsUsed).toBe(20);
    expect(ttsRes.headers['x-ratelimit-limit']).toBe('60');

    await request(app.getHttpServer())
      .delete(`/api-keys/${apiKeyId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
  });

  it('Admin /admin/stats and /admin/transactions reflect top-up and revenue', async () => {
    const stats = await request(app.getHttpServer())
      .get('/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(stats.body.finance.totalTopupCents).toBe(2500);
    expect(stats.body.finance.totalRevenueCents).toBe(1900);
    expect(stats.body.tts.totalGenerations).toBe(1);
  });
});
