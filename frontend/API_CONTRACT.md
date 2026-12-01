# VoxForge Backend API Contract & Security Audit

> Derived directly from `backend/src/**` and `backend/python/tts_worker.py` (source of truth).

## Base URL & Transport
- Default local backend: `http://localhost:3000` (configurable via `PORT`, currently running on `3010` in this dev environment when `3000` is occupied).
- Swagger UI: `<BACKEND_API_URL>/docs`
- JSON body limit: `25mb` (`express.json({ limit: '25mb' })`).
- Exposed CORS headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `Retry-After`.
- Global `ValidationPipe`: `whitelist: true`, `transform: true`, `forbidNonWhitelisted: false`.

---

## Authentication & Guards
- **`JwtAuthGuard`**: Requires `Authorization: Bearer <jwt>` (explicitly rejects `tts_` API keys). Verifies JWT and loads `user` + `plan` via `AuthService.getUserWithPlan(sub)`. Returns `401` on missing/invalid/expired JWT; note `JwtAuthGuard` catches `ForbiddenException` from `getUserWithPlan` when `is_active === 0` and rethrows `401 Invalid or expired JWT token.` (whereas `POST /auth/login` throws `403` directly for suspended accounts).
- **`FlexibleAuthGuard`**: Accepts `x-api-key: tts_live_...`, `Authorization: Bearer tts_live_...`, or `Authorization: Bearer <jwt>`.
- **`AdminGuard`**: Requires `req.auth.user.role === 'admin'`, otherwise `403 Administrator access is required.`
- **`PlanRateLimitGuard`**: Sliding 60-second in-memory window per `user:<id>` (fallback `ip:<ip>`), limit = `plan.rpm_limit` (default 30). Sets `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and on `429` sets `Retry-After` and returns `{ statusCode: 429, error, message, retryAfterSec }`.

---

## Endpoints

### 1. Auth (`/auth`)
- **`POST /auth/register`** (Public)
  - Request: `{ email: string (email), password: string (8–128), name: string (2–80) }`
  - Response `201`: `{ accessToken: string, user: UserRecordWithoutPasswordHash (snake_case), plan: PlanRecord (snake_case, features_json string) }`
  - Errors: `400` validation, `409` duplicate email.
- **`POST /auth/login`** (Public)
  - Request: `{ email: string (email), password: string (min 1) }`
  - Response `201`: `{ accessToken: string, user: UserRecordWithoutPasswordHash (snake_case), plan: PlanRecord (snake_case) }`
  - Errors: `400` validation, `401` invalid credentials, `403` suspended account.
- **`GET /auth/me`** (`JwtAuthGuard`)
  - Response `200`: `{ user: UserRecordWithoutPasswordHash (snake_case), plan: PlanRecord & { features: string[] } }`
  - Note: `user` uses snake_case (`balance_cents`, `is_active`, `plan_id`, `period_start`, `chars_used`, `requests_used`, `created_at`). `plan` also uses snake_case (`price_monthly_cents`, `monthly_char_limit`, `rpm_limit`, `max_chars_per_request`, `max_api_keys`) plus parsed `features: string[]`.

**Not implemented in backend (future requirements):** Google OAuth, email verification, password reset, refresh tokens, profile editing, password change.

### 2. Text-to-Speech (`/tts`, `/v1/tts`)
- **`GET /tts/health`** (Public)
  - Response `200`: `{ ready: boolean, device: string, engines: string[], audioDir: string, voicesCount: number }`
  - **Security note:** `audioDir` leaks an internal filesystem path — the frontend must NEVER render `audioDir`.
- **`GET /tts/voices`** (Public)
  - Response `200`: `{ voices: Array<{ id, name, accent, languageCode, gender }> }`
  - Returns Kokoro voices when loaded (e.g. `af_heart`, 54 voices), or a single `omnivoice_default` fallback if Kokoro is unavailable.
- **`GET /tts/languages`** (Public)
  - Response `200`: `{ languages: Array<{ code, name, sampleText }> }` (16 entries: `auto`, `en-us`, `en-gb`, `uz`, `ru`, `tr`, `es`, `fr-fr`, `de`, `it`, `pt-br`, `ar`, `hi`, `ja`, `cmn`, `ko`).
  - **Kokoro supported languages** (from `tts_worker.py`): `en-us`, `en-gb`, `es`, `fr-fr`, `it`, `pt-br`, `hi`, `ja`, `cmn` (any other language auto-routes to OmniVoice in the worker).
- **`POST /tts`** & **`POST /v1/tts`** (`FlexibleAuthGuard`, `PlanRateLimitGuard`)
  - Request (`SynthesizeDto`):
    - `text` (required, string, minLength 1, max = `plan.max_chars_per_request`)
    - `engine?`: `'omnivoice' | 'kokoro'`
    - `language?`: string (e.g., `'en-us'`, `'uz'`, `'auto'`)
    - `voice?`: string (Kokoro voice ID, e.g., `'af_heart'`)
    - `speed?`: number (`0.5`–`2.0`)
    - `gender?`: `'male' | 'female'`
    - `age?`: `'child' | 'teenager' | 'young adult' | 'middle-aged' | 'elderly'`
    - `pitch?`: `'very low pitch' | 'low pitch' | 'moderate pitch' | 'high pitch' | 'very high pitch'`
    - `style?`: `'whisper'`
    - `accent?`: string (e.g., `'american accent'`)
    - `instruct?`: string (custom OmniVoice voice description; overrides individual voice attributes if provided)
    - `refAudioBase64?`: string (raw Base64 or `data:audio/<ext>;base64,...`; worker supports `.wav`, `.mp3`, `.ogg`, `.m4a`, `.webm`; max JSON body 25MB => ~18MB binary file ceiling)
    - `refText?`: string (optional transcript of reference audio)
    - `filename?`: string
    - `isPreview?`: boolean (when `true` on short Kokoro samples <= 120 chars, bills at `2x` min 60 tokens and hides from `GET /tts/history`)
    - `source?`: `'studio' | 'voice_design' | 'voice_cloning' | 'preview' | 'api'`
  - **Weighted Token Billing**:
    - Voice Library preview (`isPreview: true`, Kokoro <= 120 chars): `max(60, chars * 2)` (`2x`)
    - Kokoro ONNX: `max(75, chars * 3)` (`3x`)
    - OmniVoice (Studio / Voice Design): `max(125, chars * 5)` (`5x`)
    - OmniVoice Cloning (`refAudioBase64`): `max(200, chars * 8)` (`8x`)
  - Response `201`: `{ message, id, filename, filePath, sampleRate, audioUrl, charsUsed, tokensUsed, textCharCount, costMultiplier, source, remainingChars }`
    - **Security note:** `filePath` is an internal server path — never expose in UI.
  - Errors: `400` text > `max_chars_per_request` or DTO error, `401` auth, `402` monthly quota exceeded, `429` rate limit, `500` worker error.
- **`GET /tts/history?limit=50`** (`FlexibleAuthGuard`)
  - Returns ONLY real generated clips (`source != 'preview'`) whose `.wav` files exist on disk.
  - Response `200`: `{ history: Array<{ id, textPreview, charCount, tokensUsed, source, voice, language, speed, filename, sampleRate, audioUrl, createdAt }> }`
- **`DELETE /tts/history/:id`** (`FlexibleAuthGuard`)
  - Response `200`: `{ message: 'Audio generation deleted.', id }`
- **`GET /tts/audio/:filename`** (Public — see Security Audit)
  - Streams `audio/wav`.

### 3. Pricing & Billing
- **`GET /pricing/plans`** (Public)
  - Response `200`: `{ plans: Array<{ id, name, description, priceMonthlyUsd, priceMonthlyCents, monthlyCharLimit, rpmLimit, maxCharsPerRequest, maxApiKeys, features: string[] }> }`
- **`GET /billing/usage`** (`JwtAuthGuard`)
  - Response `200`: `{ planId, planName, balanceCents, balanceUsd, periodStart, charsUsed, monthlyCharLimit, remainingChars, requestsUsed, rpmLimit, maxCharsPerRequest, percentUsed }`
- **`GET /billing/transactions?limit=50`** (`JwtAuthGuard`)
  - Response `200`: `{ transactions: Array<{ id, type, amountCents, amountUsd, balanceAfterCents, balanceAfterUsd, note, createdAt }> }`
- **`POST /billing/subscribe`** (`JwtAuthGuard`)
  - Request: `{ planId: 'free' | 'pro' | 'business' }`
  - Response `201`: `{ message, usage }`
  - Errors: `402` insufficient wallet balance, `404` plan not found.

### 4. Developer API Keys (`/api-keys`, `JwtAuthGuard`)
- **`GET /api-keys`** -> `{ apiKeys: Array<{ id, name, keyPrefix, lastUsedAt, revokedAt, active, createdAt }> }`
- **`POST /api-keys`** -> Request `{ name: string (2–60) }` -> Response `201`: `{ id, name, keyPrefix, apiKey, createdAt, warning }` (403 if plan `max_api_keys` reached)
- **`DELETE /api-keys/:id`** -> `{ message: 'API key revoked.', id }`

### 5. Admin (`/admin`, `JwtAuthGuard` + `AdminGuard`)
- **`GET /admin/stats`** -> `{ users: { total, active, admins, byPlan: Array<{ planId, count }> }, tts: { totalGenerations, totalCharsGenerated }, finance: { totalTopupCents, totalTopupUsd, totalRevenueCents, totalRevenueUsd, totalUserBalanceCents, totalUserBalanceUsd }, recentTransactions }`
- **`GET /admin/users?search=&planId=&limit=&offset=`** -> `{ total, limit, offset, users: Array<AdminUserSummary> }`
- **`GET /admin/users/:id`** -> `{ user: AdminUserDetail, apiKeys: Array<snake_case api_keys row>, transactions, generations }`
  - **Normalization note:** `apiKeys` inside `GET /admin/users/:id` returns raw SQLite `snake_case` columns (`key_prefix`, `last_used_at`, `revoked_at`, `created_at`), unlike `GET /api-keys` which returns `camelCase`! The frontend API layer normalizes this.
- **`POST /admin/users/:id/topup`** -> Request `{ amountUsd?: number (>=0.01) | amountCents?: int (>=1), note?: string (<=200) }` -> Response `{ message, userId, balanceCents, balanceUsd, transaction }`
- **`POST /admin/users/:id/debit`** -> Request same as topup -> Response `{ message, userId, balanceCents, balanceUsd, transactionId }` (400 if insufficient balance)
- **`PATCH /admin/users/:id`** -> Request `{ planId?, role?: 'user' | 'admin', isActive?: boolean, resetUsage?: boolean }` -> Response `getUserDetails(id)`
- **`GET /admin/transactions?userId=&type=&limit=&offset=`** -> `{ total, limit, offset, transactions }`
- **`GET /admin/plans`** -> `{ plans: Array<Plan> }`
- **`PATCH /admin/plans/:id`** -> Request `{ priceMonthlyCents?, monthlyCharLimit?, rpmLimit?, maxCharsPerRequest?, maxApiKeys?, description?, features?: string[] }` -> Response updated `Plan`
- **`GET /admin/generations?userId=&limit=&offset=`** -> `{ total, limit, offset, generations }`

---

## Backend Security Audit Findings (Production Recommendations)
1. **Unauthenticated public audio route (`GET /tts/audio/:filename`)**: No authentication or ownership check. Anyone who guesses or obtains a filename can stream/download another user's private audio. **Recommendation:** Protect with `FlexibleAuthGuard` + ownership check (`tts_generations.user_id === req.auth.user.id || role === 'admin'`) or short-lived HMAC-signed URLs.
2. **Internal filesystem path leakage**: `GET /tts/health` returns `audioDir`, and `POST /tts` returns `filePath`. **Recommendation:** Strip both fields from public API responses in the backend. (The frontend proxy strips/ignores them.)
3. **Default admin credentials**: `DatabaseService.seedDefaultAdmin()` falls back to `admin@tts.local` / `Admin123!` when env vars are unset. **Recommendation:** Require explicit `ADMIN_EMAIL` / `ADMIN_PASSWORD` in production and force rotation.
4. **JWT secret fallback & expiration**: `AuthModule` should fail closed if `JWT_SECRET` is missing/default in production.
5. **Production CORS**: `.env.example` sets `CORS_ORIGIN=*`. Restrict to the exact frontend origin in production.
6. **Atomic wallet & quota updates (FIXED)**: `PricingService.subscribe`, `AdminService.topUpUser`/`debitUser`, and `TtsService.synthesizeForUser` now wrap balance/quota checks and mutations in SQLite `BEGIN IMMEDIATE ... COMMIT` transactions.
7. **Suspended user error code mismatch (FIXED)**: `JwtAuthGuard` and `FlexibleAuthGuard` now rethrow `ForbiddenException` (403) instead of masking suspended accounts as `401`.
8. **Reference audio validation**: `decode_ref_audio_to_temp()` trusts the MIME subtype and Base64 payload without checking magic bytes, decoded file size limits, or audio duration limits.
9. **In-memory rate limiting**: `PlanRateLimitGuard` stores windows in a process-local `Map`, which resets on restart and does not share state across multiple instances.
