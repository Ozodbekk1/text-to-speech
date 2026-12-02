import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomUUID } from 'crypto';
import {
  DatabaseService,
  PlanRecord,
  UserRecord,
} from '../database/database.service';
import {
  ChangePasswordDto,
  DeleteAccountDto,
  GoogleCallbackDto,
  LoginDto,
  RegisterDto,
  UpdateProfileDto,
} from './auth.dto';
import { hashPassword, verifyPassword } from './password.util';

export interface GoogleProfilePayload {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

interface GoogleIdTokenPayload {
  iss?: string;
  aud?: string;
  exp?: number;
  sub?: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
  picture?: string;
}

export type SafeUserRecord = Omit<UserRecord, 'password_hash'> & {
  has_password: boolean;
};

export interface AuthenticatedContext {
  user: SafeUserRecord;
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

    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!user.password_hash) {
      throw new UnauthorizedException(
        'This account uses Google Sign-In. Please continue with Google.',
      );
    }

    if (!verifyPassword(dto.password, user.password_hash)) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });
    const profile = this.getUserWithPlan(user.id);

    return { accessToken, ...profile };
  }

  updateProfile(userId: string, dto: UpdateProfileDto) {
    const db = this.dbService.connection;
    const trimmedName = dto.name.trim();
    if (trimmedName.length < 2) {
      throw new BadRequestException('Full name must be at least 2 characters.');
    }

    let nextAvatarUrl: string | null | undefined = undefined;
    if (dto.avatarUrl !== undefined) {
      const cleaned = dto.avatarUrl.trim();
      if (!cleaned) {
        nextAvatarUrl = null;
      } else if (
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(
          cleaned,
        )
      ) {
        if (cleaned.length > 350_000) {
          throw new BadRequestException(
            'Uploaded avatar image is too large. Please choose a smaller photo.',
          );
        }
        nextAvatarUrl = cleaned;
      } else {
        if (cleaned.length > 512) {
          throw new BadRequestException('Avatar URL is too long.');
        }
        try {
          const parsed = new URL(cleaned);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            throw new BadRequestException('Avatar URL must use http or https.');
          }
          nextAvatarUrl = cleaned;
        } catch (err) {
          if (err instanceof BadRequestException) throw err;
          throw new BadRequestException('Avatar URL must be a valid URL.');
        }
      }
    }

    if (nextAvatarUrl !== undefined) {
      db.prepare('UPDATE users SET name = ?, avatar_url = ? WHERE id = ?').run(
        trimmedName,
        nextAvatarUrl,
        userId,
      );
    } else {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(
        trimmedName,
        userId,
      );
    }

    const profile = this.getUserWithPlan(userId);
    return {
      user: profile.user,
      plan: {
        ...profile.plan,
        features: JSON.parse(profile.plan.features_json),
      },
    };
  }

  changePassword(userId: string, dto: ChangePasswordDto) {
    const db = this.dbService.connection;
    const user = db
      .prepare('SELECT id, password_hash FROM users WHERE id = ?')
      .get(userId) as { id: string; password_hash: string } | undefined;

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (user.password_hash) {
      if (!dto.currentPassword) {
        throw new BadRequestException('Current password is required.');
      }
      if (!verifyPassword(dto.currentPassword, user.password_hash)) {
        throw new UnauthorizedException('Current password is incorrect.');
      }
      if (dto.currentPassword === dto.newPassword) {
        throw new BadRequestException(
          'New password must be different from your current password.',
        );
      }
    }

    const newHash = hashPassword(dto.newPassword);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      newHash,
      userId,
    );

    return {
      ok: true,
      message: user.password_hash
        ? 'Password updated successfully.'
        : 'Password set successfully. You can now sign in with email and password.',
    };
  }

  deleteAccount(userId: string, dto: DeleteAccountDto) {
    if (dto.confirmation?.trim() !== 'DELETE') {
      throw new BadRequestException('Type DELETE to confirm account deletion.');
    }

    const db = this.dbService.connection;
    const user = db
      .prepare('SELECT id, role, password_hash FROM users WHERE id = ?')
      .get(userId) as
      | { id: string; role: string; password_hash: string }
      | undefined;

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (user.role === 'admin') {
      const otherAdmins = db
        .prepare(
          `SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1 AND id != ?`,
        )
        .get(userId) as { count: number };
      if (Number(otherAdmins?.count ?? 0) === 0) {
        throw new ForbiddenException(
          'Cannot delete the last active administrator account.',
        );
      }
    }

    if (user.password_hash) {
      if (!dto.password) {
        throw new BadRequestException(
          'Please enter your current password to delete your account.',
        );
      }
      if (!verifyPassword(dto.password, user.password_hash)) {
        throw new UnauthorizedException('Incorrect password.');
      }
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    return { ok: true, message: 'Your account has been permanently deleted.' };
  }

  getGoogleOAuthStatus(): { enabled: boolean } {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    return {
      enabled: Boolean(clientId && clientSecret),
    };
  }

  buildGoogleAuthUrl(params: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): { url: string } {
    const { clientId } = this.requireGoogleCredentials();

    if (!params.state || params.state.length < 16) {
      throw new BadRequestException('Invalid OAuth state parameter.');
    }
    if (!params.codeChallenge || params.codeChallenge.length < 32) {
      throw new BadRequestException('Invalid PKCE code challenge.');
    }

    const redirectUri = this.resolveGoogleRedirectUri(params.redirectUri);

    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', params.state);
    url.searchParams.set('code_challenge', params.codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('access_type', 'online');
    url.searchParams.set('prompt', 'select_account');

    return { url: url.toString() };
  }

  async authenticateWithGoogle(dto: GoogleCallbackDto) {
    const { clientId, clientSecret } = this.requireGoogleCredentials();
    const redirectUri = this.resolveGoogleRedirectUri(dto.redirectUri);

    const tokenBody = new URLSearchParams({
      code: dto.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });
    if (dto.codeVerifier) {
      tokenBody.set('code_verifier', dto.codeVerifier);
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenBody.toString(),
    });

    const tokenData = (await tokenRes.json().catch(() => null)) as {
      access_token?: string;
      id_token?: string;
      error?: string;
      error_description?: string;
    } | null;

    if (!tokenRes.ok || !tokenData?.access_token || !tokenData?.id_token) {
      throw new UnauthorizedException(
        tokenData?.error_description ||
          'Failed to exchange Google authorization code.',
      );
    }

    const idPayload = this.decodeAndVerifyIdTokenClaims(
      tokenData.id_token,
      clientId,
    );

    const userInfoRes = await fetch(
      'https://openidconnect.googleapis.com/v1/userinfo',
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
      },
    );

    const userInfo = (await userInfoRes
      .json()
      .catch(() => null)) as GoogleProfilePayload | null;

    if (
      !userInfoRes.ok ||
      !userInfo?.sub ||
      !userInfo?.email ||
      userInfo.sub !== idPayload.sub
    ) {
      throw new UnauthorizedException('Unable to verify Google user profile.');
    }

    if (!userInfo.email_verified) {
      throw new UnauthorizedException(
        'Your Google account email address is not verified.',
      );
    }

    return this.upsertGoogleUser({
      sub: userInfo.sub,
      email: userInfo.email,
      email_verified: true,
      name: userInfo.name || idPayload.name,
      picture: userInfo.picture || idPayload.picture,
    });
  }

  async upsertGoogleUser(profile: GoogleProfilePayload) {
    const db = this.dbService.connection;
    const email = profile.email.trim().toLowerCase();
    const displayName =
      (profile.name || email.split('@')[0] || 'Google User').trim().slice(0, 80);
    const avatarUrl = profile.picture?.trim() || null;

    let user = db
      .prepare('SELECT * FROM users WHERE google_id = ?')
      .get(profile.sub) as unknown as UserRecord | undefined;

    if (!user) {
      user = db
        .prepare('SELECT * FROM users WHERE email = ?')
        .get(email) as unknown as UserRecord | undefined;

      if (user) {
        db.prepare(
          `UPDATE users
           SET google_id = ?,
               avatar_url = COALESCE(avatar_url, ?)
           WHERE id = ?`,
        ).run(profile.sub, avatarUrl, user.id);
      } else {
        const id = randomUUID();
        const now = new Date().toISOString();
        const periodStart = DatabaseService.currentMonthStartIso();

        db.prepare(
          `INSERT INTO users (
            id, email, name, password_hash, google_id, auth_provider, avatar_url,
            plan_id, period_start, chars_used, requests_used, created_at
          ) VALUES (?, ?, ?, '', ?, 'google', ?, 'free', ?, 0, 0, ?)`,
        ).run(id, email, displayName, profile.sub, avatarUrl, periodStart, now);

        user = db
          .prepare('SELECT * FROM users WHERE id = ?')
          .get(id) as unknown as UserRecord;
      }
    } else if (avatarUrl && user.avatar_url !== avatarUrl) {
      db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(
        avatarUrl,
        user.id,
      );
    }

    const sessionProfile = this.getUserWithPlan(user.id);
    const accessToken = await this.jwtService.signAsync({
      sub: sessionProfile.user.id,
      email: sessionProfile.user.email,
    });

    return { accessToken, ...sessionProfile };
  }

  private requireGoogleCredentials(): {
    clientId: string;
    clientSecret: string;
  } {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException(
        'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.',
      );
    }
    return { clientId, clientSecret };
  }

  private resolveGoogleRedirectUri(requestedUri: string): string {
    const configured = process.env.GOOGLE_CALLBACK_URL?.trim();
    const candidate = configured || requestedUri;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Invalid protocol');
      }
      return parsed.toString();
    } catch {
      throw new BadRequestException('Invalid Google OAuth redirect URI.');
    }
  }

  private decodeAndVerifyIdTokenClaims(
    idToken: string,
    expectedClientId: string,
  ): GoogleIdTokenPayload {
    const parts = idToken.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Malformed Google ID token.');
    }

    let payload: GoogleIdTokenPayload;
    try {
      payload = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf8'),
      ) as GoogleIdTokenPayload;
    } catch {
      throw new UnauthorizedException('Unable to decode Google ID token.');
    }

    const validIssuers = new Set([
      'https://accounts.google.com',
      'accounts.google.com',
    ]);
    if (!payload.iss || !validIssuers.has(payload.iss)) {
      throw new UnauthorizedException('Invalid Google ID token issuer.');
    }
    if (payload.aud !== expectedClientId) {
      throw new UnauthorizedException('Invalid Google ID token audience.');
    }
    if (!payload.exp || payload.exp * 1000 <= Date.now()) {
      throw new UnauthorizedException('Google ID token has expired.');
    }
    if (!payload.sub || !payload.email) {
      throw new UnauthorizedException('Incomplete Google ID token payload.');
    }
    if (payload.email_verified !== true && payload.email_verified !== 'true') {
      throw new UnauthorizedException(
        'Google account email address is not verified.',
      );
    }

    return payload;
  }

  getUserWithPlan(userId: string): {
    user: SafeUserRecord;
    plan: PlanRecord;
  } {
    const db = this.dbService.connection;
    let user = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(userId) as unknown as UserRecord | undefined;

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (!user.is_active) {
      throw new ForbiddenException('Your account has been suspended by an administrator.');
    }

    // Settle expired paid 1-month subscription cycle (auto-renew, execute scheduled downgrade, or expire to Free)
    if (
      user.plan_expires_at &&
      new Date(user.plan_expires_at).getTime() <= Date.now()
    ) {
      this.settleExpiredPlanCycle(user.id);
      user = db
        .prepare('SELECT * FROM users WHERE id = ?')
        .get(userId) as unknown as UserRecord;
    }

    // Calendar-month quota reset for Free / non-expiring plans
    const currentMonth = DatabaseService.currentMonthStartIso();
    if (!user.plan_expires_at && user.period_start < currentMonth) {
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

    const { password_hash: pwHash, ...safeUser } = user;
    return {
      user: {
        ...safeUser,
        has_password: Boolean(pwHash),
      },
      plan,
    };
  }

  private settleExpiredPlanCycle(userId: string) {
    const db = this.dbService.connection;
    db.exec('BEGIN IMMEDIATE');
    try {
      const user = db
        .prepare('SELECT * FROM users WHERE id = ?')
        .get(userId) as unknown as UserRecord | undefined;

      if (
        !user ||
        !user.plan_expires_at ||
        new Date(user.plan_expires_at).getTime() > Date.now()
      ) {
        db.exec('COMMIT');
        return;
      }

      const nowIso = new Date().toISOString();
      const targetPlanId = user.pending_plan_id ?? user.plan_id;
      const targetPlan = db
        .prepare('SELECT * FROM plans WHERE id = ?')
        .get(targetPlanId) as unknown as PlanRecord | undefined;

      if (!targetPlan || targetPlan.price_monthly_cents <= 0) {
        db.prepare(
          `UPDATE users
           SET plan_id = 'free',
               plan_started_at = NULL,
               plan_expires_at = NULL,
               pending_plan_id = NULL,
               period_start = ?,
               chars_used = 0,
               requests_used = 0
           WHERE id = ?`,
        ).run(DatabaseService.currentMonthStartIso(), userId);
        db.exec('COMMIT');
        return;
      }

      if (user.balance_cents >= targetPlan.price_monthly_cents) {
        const newBalance = user.balance_cents - targetPlan.price_monthly_cents;
        const nextExpires = DatabaseService.addOneMonthIso(nowIso);
        const note = user.pending_plan_id
          ? `Scheduled monthly switch to ${targetPlan.name} plan`
          : `Monthly renewal: ${targetPlan.name} plan`;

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
        ).run(newBalance, targetPlan.id, nowIso, nextExpires, nowIso, userId);

        db.prepare(
          `INSERT INTO wallet_transactions (id, user_id, admin_id, type, amount_cents, balance_after_cents, note, created_at)
           VALUES (?, ?, NULL, 'plan_purchase', ?, ?, ?, ?)`,
        ).run(
          randomUUID(),
          userId,
          -targetPlan.price_monthly_cents,
          newBalance,
          note,
          nowIso,
        );
      } else {
        // Insufficient wallet balance at cycle boundary -> gracefully revert to Free
        db.prepare(
          `UPDATE users
           SET plan_id = 'free',
               plan_started_at = NULL,
               plan_expires_at = NULL,
               pending_plan_id = NULL,
               period_start = ?,
               chars_used = 0,
               requests_used = 0
           WHERE id = ?`,
        ).run(DatabaseService.currentMonthStartIso(), userId);
      }

      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }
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
