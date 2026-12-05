# Hesabu Pay

**Hesabu Pay** is a mobile-first commercial fleet ledger and daily *hesabu* tracking platform for Tanzanian vehicle owners (*Tajiri*) managing Boda Boda, Bajaji, Daladala, and other commercial vehicles.

- **Locales:** Swahili (`sw`, default at `/`) and English (`en`, at `/en`)
- **Currency:** Tanzanian Shilling (`TZS` / `/=`) stored strictly as integers
- **Timezone:** `Africa/Dar_es_Salaam` (UTC+3)

---

## Tech Stack

- **Framework:** Next.js 15 (App Router) + TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS + shadcn/ui + Lucide Icons
- **Internationalization:** `next-intl` (`sw` default, `en` secondary via `localePrefix: "as-needed"`)
- **Database:** PostgreSQL 16/17 + Prisma ORM
- **Authentication:**
  - **Normal Login:** Normalized Tanzanian Phone (`+255...`) + Password (`Argon2id`) — **zero SMS OTP cost on login**
  - **Account Registration & Password Recovery:** 6-character uppercase alphanumeric SMS OTP (`HMAC-SHA256` hashed, 10-minute expiry, max 5 attempts, max 3 requests / 15 min)
  - **Sessions:** 1-hour HTTP-only encrypted JWT (`jose` `A256GCM`) with server-validated `sessionVersion` invalidation
- **Testing:** Vitest (unit & API/DB integration tests) + Playwright (mobile-first E2E journeys)

---

## Local Setup

### 1. Start PostgreSQL (With or Without Docker)

#### Option A: Without Docker (Local Isolated PostgreSQL Cluster)
If PostgreSQL 16/17 binaries are installed on Windows, start an isolated project-local cluster in `.pgdata-dev` on port `5433`:

```bash
npm run db:local:fg
```

Set `DATABASE_URL` in `.env` to:
```env
DATABASE_URL="postgresql://hesabupay@127.0.0.1:5433/hesabupay?schema=public"
```

#### Option B: With Docker Compose (`docker-compose.yml`)
```bash
docker compose up -d
docker compose ps
```

Set `DATABASE_URL` in `.env` to:
```env
DATABASE_URL="postgresql://hesabupay:hesabupay_dev@localhost:5432/hesabupay?schema=public"
```

### 2. Environment Variables

Copy `.env.example` to `.env` and set a strong 32+ character `AUTH_SECRET`:

```bash
cp .env.example .env
```

### 3. Run Database Migrations

```bash
# Apply migrations during development (creates new SQL migrations if schema changed)
npx prisma migrate dev

# Apply committed migrations in staging/production
npm run db:migrate
```

### 4. Run the Application

```bash
npm install
npm run dev
```

- **Landing Page:** `http://localhost:3000` (`/` Swahili, `/en` English)
- **Register:** `http://localhost:3000/register`
- **Login:** `http://localhost:3000/login`
- **Forgot Password:** `http://localhost:3000/forgot-password`
- **Protected Owner Dashboard:** `http://localhost:3000/app`

---

## Development OTP Display vs. Production Beem Africa SMS

### Development Testing (`OTP_DEV_DISPLAY`)
When **both** `NODE_ENV=development` and `OTP_DEV_DISPLAY="true"` are active:
1. A genuine cryptographically random 6-character alphanumeric OTP (e.g., `A7K2M9`, excluding `O`, `0`, `I`, `1`) is generated and stored as an `HMAC-SHA256` hash in PostgreSQL.
2. On `/verify-otp`, a dark **Development OTP** banner displays the generated code with a 1-click **Copy** button.
3. Entering the code executes the full backend verification transaction (no validation bypass).

### Production SMS Configuration (Beem Africa)
In production (`NODE_ENV=production`), `OTP_DEV_DISPLAY` is hard-disabled on the server—raw OTPs are **never** returned in API responses, cookies, logs, or UI. Configure Beem Africa in environment variables:

```env
NODE_ENV="production"
OTP_DEV_DISPLAY="false"
SMS_PROVIDER="beem"
BEEM_API_KEY="your-beem-api-key"
BEEM_SECRET_KEY="your-beem-secret-key"
BEEM_SENDER_ID="HESABUPAY"
```

---

## Authentication API Contracts (`/api/v1/auth/*`)

All state-changing `POST` endpoints validate `Origin`/`Host` CSRF headers, enforce `Cache-Control: no-store`, and validate payloads with `zod`.

| Endpoint | Method | Payload | Success (`200`) | Error Codes |
|---|---|---|---|---|
| `/api/v1/auth/register` | `POST` | `{ name, phone, password, confirmPassword, language, pdpaConsent }` | Sets `hesabu_otp_ctx` cookie; returns `{ ok: true, flow: "register", maskedPhone, expiresAtMs, redirectTo }` | `400 VALIDATION_ERROR`, `409 PHONE_ALREADY_REGISTERED`, `429 OTP_RATE_LIMITED` |
| `/api/v1/auth/request-otp` | `POST` | `{ flow: "register" \| "recovery", phone?, locale? }` | Rotates OTP & updates `hesabu_otp_ctx` cookie; generic response on recovery to prevent enumeration | `400 NO_PENDING_REGISTRATION`, `429 OTP_RATE_LIMITED` |
| `/api/v1/auth/verify-otp` | `POST` | `{ code, flow?, phone? }` | `register`: creates `Owner` transactionally & sets 1h `hesabu_session` cookie. `recovery`: sets single-use `hesabu_pw_reset` cookie | `400 INVALID_OTP_CODE` (`remainingAttempts`), `400 OTP_EXPIRED`, `429 OTP_MAX_ATTEMPTS_EXCEEDED` |
| `/api/v1/auth/login` | `POST` | `{ phone, password }` | Verifies `Argon2id` hash without OTP; sets 1h `hesabu_session` cookie (`Max-Age=3600`) | `401 INVALID_CREDENTIALS`, `429 LOGIN_RATE_LIMITED` |
| `/api/v1/auth/reset-password` | `POST` | `{ password, confirmPassword }` (requires `hesabu_pw_reset` cookie) | Updates `passwordHash`, increments `Owner.sessionVersion` (revoking old sessions), clears auth cookies | `400 VALIDATION_ERROR`, `401 RESET_SESSION_INVALID_OR_EXPIRED` |
| `/api/v1/auth/logout` | `POST` | `{}` | Clears `hesabu_session`, `hesabu_otp_ctx`, and `hesabu_pw_reset` cookies | `403 CSRF_ORIGIN_MISMATCH` |
| `/api/v1/auth/session` | `GET` | — | Returns `{ authenticated: true, owner }` if JWT & DB `sessionVersion` are valid | `401 { authenticated: false }` |

---

## Testing

```bash
# Run Vitest unit + API/PostgreSQL integration suite
npm test

# Run Playwright mobile E2E suite
npm run test:e2e
```
