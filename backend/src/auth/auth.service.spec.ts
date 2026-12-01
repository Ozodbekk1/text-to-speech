import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';
import { AuthService } from './auth.service';

describe('AuthService (Google OAuth)', () => {
  let dbService: DatabaseService;
  let jwtService: JwtService;
  let authService: AuthService;
  const origEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...origEnv };
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_CALLBACK_URL;

    dbService = new DatabaseService();
    dbService.init(':memory:');
    jwtService = new JwtService({ secret: 'test-secret' });
    authService = new AuthService(dbService, jwtService);
  });

  afterEach(() => {
    dbService.onModuleDestroy();
    process.env = { ...origEnv };
    jest.restoreAllMocks();
  });

  it('reports disabled when Google env vars are missing and enabled when configured', () => {
    expect(authService.getGoogleOAuthStatus()).toEqual({ enabled: false });

    process.env.GOOGLE_CLIENT_ID = 'client-id-123';
    process.env.GOOGLE_CLIENT_SECRET = 'client-secret-456';
    expect(authService.getGoogleOAuthStatus()).toEqual({ enabled: true });
  });

  it('throws 503 when building Google OAuth URL without credentials', () => {
    expect(() =>
      authService.buildGoogleAuthUrl({
        state: 'a'.repeat(32),
        codeChallenge: 'b'.repeat(43),
        redirectUri: 'http://localhost:3001/api/auth/google/callback',
      }),
    ).toThrow(ServiceUnavailableException);
  });

  it('builds a valid PKCE S256 Google OAuth authorization URL', () => {
    process.env.GOOGLE_CLIENT_ID = 'my-client-id.apps.googleusercontent.com';
    process.env.GOOGLE_CLIENT_SECRET = 'my-secret';

    const { url } = authService.buildGoogleAuthUrl({
      state: '1234567890abcdef1234567890abcdef',
      codeChallenge: 'challenge_value_with_enough_length_for_pkce_s256',
      redirectUri: 'http://localhost:3001/api/auth/google/callback',
    });

    const parsed = new URL(url);
    expect(parsed.origin).toBe('https://accounts.google.com');
    expect(parsed.pathname).toBe('/o/oauth2/v2/auth');
    expect(parsed.searchParams.get('client_id')).toBe(
      'my-client-id.apps.googleusercontent.com',
    );
    expect(parsed.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3001/api/auth/google/callback',
    );
    expect(parsed.searchParams.get('response_type')).toBe('code');
    expect(parsed.searchParams.get('code_challenge_method')).toBe('S256');
    expect(parsed.searchParams.get('scope')).toBe('openid email profile');
  });

  it('creates a new Free-plan user on first Google login and prevents empty-password login', async () => {
    const result = await authService.upsertGoogleUser({
      sub: 'google-sub-001',
      email: 'Alice@Example.com',
      email_verified: true,
      name: 'Alice Wonder',
      picture: 'https://lh3.googleusercontent.com/avatar.png',
    });

    expect(result.accessToken).toBeTruthy();
    expect(result.user.email).toBe('alice@example.com');
    expect(result.user.name).toBe('Alice Wonder');
    expect(result.user.google_id).toBe('google-sub-001');
    expect(result.user.auth_provider).toBe('google');
    expect(result.user.avatar_url).toBe(
      'https://lh3.googleusercontent.com/avatar.png',
    );
    expect(result.plan.id).toBe('free');

    // Attempting local password login on a Google-only account returns a helpful error
    await expect(
      authService.login({ email: 'alice@example.com', password: 'anypassword' }),
    ).rejects.toThrow(
      new UnauthorizedException(
        'This account uses Google Sign-In. Please continue with Google.',
      ),
    );
  });

  it('links Google account to an existing email/password user without duplicating accounts', async () => {
    const localReg = await authService.register({
      email: 'bob@example.com',
      password: 'Password123!',
      name: 'Bob Local',
    });

    const googleLogin = await authService.upsertGoogleUser({
      sub: 'google-sub-bob',
      email: 'bob@example.com',
      email_verified: true,
      name: 'Bob Google',
      picture: 'https://lh3.googleusercontent.com/bob.png',
    });

    expect(googleLogin.user.id).toBe(localReg.user.id);
    expect(googleLogin.user.google_id).toBe('google-sub-bob');
    expect(googleLogin.user.avatar_url).toBe(
      'https://lh3.googleusercontent.com/bob.png',
    );
  });

  it('rejects suspended users signing in via Google', async () => {
    const created = await authService.upsertGoogleUser({
      sub: 'google-sub-suspended',
      email: 'suspended@example.com',
      email_verified: true,
      name: 'Suspended User',
    });

    dbService.connection
      .prepare('UPDATE users SET is_active = 0 WHERE id = ?')
      .run(created.user.id);

    await expect(
      authService.upsertGoogleUser({
        sub: 'google-sub-suspended',
        email: 'suspended@example.com',
        email_verified: true,
        name: 'Suspended User',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('exchanges code, verifies id_token + userinfo, and returns JWT session', async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-google-client';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';

    const fakeHeader = Buffer.from(JSON.stringify({ alg: 'RS256' })).toString(
      'base64url',
    );
    const fakePayload = Buffer.from(
      JSON.stringify({
        iss: 'https://accounts.google.com',
        aud: 'test-google-client',
        exp: Math.floor(Date.now() / 1000) + 3600,
        sub: 'google-sub-oauth-flow',
        email: 'oauth@example.com',
        email_verified: true,
        name: 'OAuth Tester',
        picture: 'https://lh3.googleusercontent.com/tester.png',
      }),
    ).toString('base64url');
    const fakeIdToken = `${fakeHeader}.${fakePayload}.signature`;

    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'ya29.mock-access-token',
          id_token: fakeIdToken,
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sub: 'google-sub-oauth-flow',
          email: 'oauth@example.com',
          email_verified: true,
          name: 'OAuth Tester',
          picture: 'https://lh3.googleusercontent.com/tester.png',
        }),
      } as Response);

    const session = await authService.authenticateWithGoogle({
      code: '4/0AcvDMrMockCode',
      redirectUri: 'http://localhost:3001/api/auth/google/callback',
      codeVerifier: 'v'.repeat(43),
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(session.user.email).toBe('oauth@example.com');
    expect(session.user.google_id).toBe('google-sub-oauth-flow');
    expect(session.accessToken).toBeTruthy();
  });
});
