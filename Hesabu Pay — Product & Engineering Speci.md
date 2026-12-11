# Hesabu Pay — Product & Engineering Specification (v1.2)

- **Product:** Hesabu Pay — Commercial Fleet & Hesabu Ledger Platform for Vehicle Owners (*Tajiri*) in Tanzania
- **Scope:** Phase 1 Web Application (Mobile-First PWA) + Public Marketing Landing Page
- **Locales:** Swahili (`sw`, default at `/`) and English (`en`, at `/en`) via `localePrefix: "as-needed"`
- **Currency:** Tanzanian Shilling (`TZS` / `/=`) — stored strictly as integers
- **Timezone:** `Africa/Dar_es_Salaam` (`EAT`, UTC+3)

---

## 1. Agent Execution Directive

You are building **Hesabu Pay**, a production-ready, mobile-first web application and public landing page for Tanzanian commercial vehicle owners (*Tajiri*) managing multi-type fleets—including **Boda Boda** (motorcycles), **Bajaji** (three-wheelers), **Daladala** (commuter buses), and other commercial transport vehicles.

### Core Product Context

In Tanzania, vehicle owners hand their vehicles over to operators/drivers (and conductors on Daladala) in exchange for a bilaterally agreed remittance called *hesabu*. Because every agreement between a vehicle owner and an operator is negotiated individually (based on vehicle condition, route, age, and local terms), both the **hesabu amount** and **collection frequency** (`DAILY`, `WEEKLY`, or `MONTHLY`) are 100% owner-configurable per vehicle with no hardcoded default rates per vehicle category. Owners currently track this in paper notebooks (*daftari*), causing disputes over paid days, untracked arrears, and zero visibility into net profit after fuel and garage repairs.

### Non-Negotiable Engineering Rules

1. **Cost-Efficient Secure Authentication:**
   - **Normal Login:** Phone number (`+255...`) + Password hashed with **Argon2id** (never triggers SMS OTP on regular logins, eliminating recurring login SMS costs).
   - **Registration & Password Recovery:** Verified via a **6-character uppercase alphanumeric SMS OTP** (unambiguous alphabet excluding `O, 0, I, 1`, `HMAC-SHA256` hashed, 10-minute expiry, max 5 attempts per code, max 3 OTP requests per phone per 15 minutes). Permanent `Owner` accounts are created transactionally **only after** OTP verification (`PendingRegistration` holds hashed registration state beforehand).
   - **Sessions:** 1-hour HTTP-only encrypted JWT (`jose` `A256GCM`, no sliding expiration) validated against `Owner.sessionVersion` on the server; password resets increment `sessionVersion` to immediately revoke prior sessions.
2. **Configurable Per-Vehicle Agreements (Amount & Frequency):** Every vehicle has its own owner-configured hesabu amount (`agreedAmount` in `TZS`), collection frequency (`DAILY`, `WEEKLY`, or `MONTHLY`), and schedule rules (`restDays` for daily agreements, `dueDayOfWeek` for weekly, `dueDayOfMonth` for monthly) defined in its `Agreement`. Never hardcode default rates by vehicle type.
3. **Vehicle-Level Ledger & Strict Owner Isolation:** Hesabu agreements, scheduled obligations, payments, and arrears belong strictly to a **Vehicle** and a **Calendar Date**—never to an individual person—and every resource query/mutation is strictly scoped by the server-authenticated `Owner.id`.
4. **Immutable Financial History:** `Payment` records are never edited or deleted. Any correction must be recorded as a new `Adjustment` entry with a mandatory audit reason (`notifyCrew` optional checkbox, unchecked by default).
5. **Effective-Dated Agreements:** Vehicle rates, frequencies, and rest/due days are stored as non-overlapping effective-dated records (`effectiveFrom`, `effectiveTo`). Updating a vehicle's agreement closes the active agreement and creates a new one so historical obligations and arrears never recalculate retroactively.
6. **Explicit Scheduled Obligations & Today vs. Overdue Separation:**
   - Active vehicles generate `DailyObligation` records according to their active agreement (`PENDING`, `PAID`, `PARTIAL`, `MISSED`, `REST_DAY`, or `INACTIVE_GARAGE`).
   - Rest days and garage/maintenance days set `expectedAmount = 0` and never accrue arrears.
   - Unlogged scheduled days remain `PENDING` until the owner acts on them—never auto-marked `PAID` or `MISSED`.
   - **Today's `PENDING` obligation** stays separate from **Overdue Arrears** until midnight (`00:00 EAT` in `Africa/Dar_es_Salaam`) passes or today is acted upon.
   - Toggling a vehicle to `MAINTENANCE` or `INACTIVE` sets **today's** unlogged (`PENDING`, zero-payment) obligation to `INACTIVE_GARAGE` (`expectedAmount = 0`), leaving past dates untouched.
7. **Crew Replacement & Archival:** Each vehicle supports at most **one active `DRIVER`** at a time (plus at most **one active `CONDUCTOR`** for `DALADALA` and `OTHER`). Replacing a crew member archives/end-dates (`endDate` / `endedAt`) their `Assignment` record rather than hard-deleting.
8. **Separated Expenses:** Vehicle expenses (`FUEL`, `REPAIR`, `FINE`, `INSURANCE_LICENSE`, `OTHER`) are tracked separately from operator hesabu collection and reduce **Net Vehicle Profit** on reports.
9. **Reliable SMS Outbox + 8:00 AM EAT Owner Reminder:**
   - **Crew Payment Receipts:** Queued in `Notification` with idempotency keys and dispatched immediately (best-effort) with cron retry on failure, showing the exact `payment.paidAmount` captured in that entry alongside remaining arrears.
   - **8:00 AM EAT Consolidated Owner Reminder:** Daily scheduled job at `08:00` (`Africa/Dar_es_Salaam`) sends one consolidated SMS reminder to owners who have unlogged `PENDING` obligations from yesterday or earlier.
10. **Integer TZS Money & Phase 1 Pricing:** Store all currency amounts as `Int` in PostgreSQL. Marketing pricing tiers are display-only in Phase 1.

---

## 2. Visual Design System

- **Primary App & Page Canvas (Light Mode):** `#FAFAFA` with `#FFFFFF` cards and `1px solid #E5E7EB` borders.
- **High-Contrast Control Plane & Hero Blocks:** `#0B0F19` (Obsidian Slate) background with `#111827` surface cards and `#1F2937` borders.
- **Primary Brand Accent:** `#0F766E` (Deep Teal) and `#10B981` (Emerald Signal).
- **Semantic Status Badges:**
  - `PAID`: `bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]`
  - `PARTIAL`: `bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]`
  - `MISSED`: `bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]`
  - `REST_DAY` / `INACTIVE_GARAGE` / `PENDING`: `bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]`
- **Typography & Mobile Ergonomics:** `Plus Jakarta Sans` (`-0.02em` headings), `JetBrains Mono` (`tabular-nums` for TZS, plate numbers, dates, and OTP codes), and minimum `48px` primary tap targets.

---

## 3. Public Landing Page (`/` & `/en`)

7-section conversion landing page:
1. **Sticky Top Navigation:** Logo, anchor links, `SW | EN` toggle, *Ingia* (`/login`), and primary CTA *Anza Bure* (`/register`).
2. **Hero Section:** Localized headline/subheadline, CTAs (`/register` + `#preview`), and interactive 3-vehicle live ledger widget (`MC 712 DKA`, `MC 109 CXY`, `T 440 DXP`) with live Swahili/English SMS receipt preview.
3. **Operational Proof Strip:** `100%` immutable ledger, `< 2 Dakika` check-in time, `SMS Papo Hapo` crew receipts.
4. **Core Capabilities Bento Grid:** `01` Daily Ledger, `02` Automated Crew SMS, `03` Expenses & Net Profit, `04` Custom Vehicle Agreements.
5. **Control Plane Workflow (`#0B0F19`):** `01` Makubaliano $\rightarrow$ `02` Makusanyo $\rightarrow$ `03` Uthibitisho $\rightarrow$ `04` Faida & Madeni.
6. **Pricing Section:** *Mpango wa Kuanza* (Free up to 2 vehicles) & *Mpango wa Tajiri* (`TZS 5,000 / vehicle / month`).
7. **FAQ Accordion & PDPA Footer:** 5 practical owner FAQs + Dar es Salaam & Tanzania PDPA compliance notice.

---

## 4. Authentication & Account Management Architecture

### 4.1 Security Parameters

| Setting | Value |
|---|---|
| Normal Login | Normalized Phone (`+255...`) + Password (`Argon2id`) — **no OTP** |
| Registration & Recovery | 6-char uppercase alphanumeric SMS OTP (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`) |
| OTP Storage & Validity | Keyed `HMAC-SHA256` + `timingSafeEqual`; 10-minute expiration |
| OTP Rate Limits | Max 5 verification attempts per OTP; max 3 OTP requests / phone / 15 min |
| Session Cookie | `hesabu_session` (`jose` `A256GCM` encrypted JWT, `HttpOnly`, `SameSite=Lax`, `Secure` in prod, `Max-Age=3600` — 1 hour, no sliding expiry) |
| Session Revocation | Validated against `Owner.sessionVersion`; incremented on password reset |
| Dev OTP Display | Shown on `/verify-otp` **only** when `NODE_ENV=development` AND `OTP_DEV_DISPLAY=true` |

### 4.2 Auth Routes & API Endpoints

- **UI Pages (`sw` at root, `en` at `/en/*`):**
  - `/register` — Full Name, Phone (`07...`, `06...`, `255...`, `+255...`), Password + Confirm Password (`Eye`/`EyeOff` toggles), Language (`sw`/`en`), PDPA consent checkbox.
  - `/verify-otp` — Masked phone, 6-char uppercase OTP input, live validity countdown, resend cooldown, and dev-only OTP banner.
  - `/login` — Phone + Password (`Eye`/`EyeOff` toggle), Forgot Password link, generic error handling & login rate-limiting.
  - `/forgot-password` $\rightarrow$ `/verify-otp?flow=recovery` $\rightarrow$ `/reset-password` — Rejects unregistered phone numbers with `404 PHONE_NOT_REGISTERED` (prompting registration), sends a 6-char OTP for registered numbers, and increments `Owner.sessionVersion` upon password reset.
- **REST Endpoints (`/api/v1/auth/*`):**
  - `POST /api/v1/auth/register`
  - `POST /api/v1/auth/request-otp`
  - `POST /api/v1/auth/verify-otp`
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/reset-password`
  - `POST /api/v1/auth/logout`
  - `GET /api/v1/auth/session`

---

## 5. Database Schema (`prisma/schema.prisma`)

Includes `Owner` (`passwordHash`, `sessionVersion`, `pdpaConsentAt`), `PendingRegistration`, `OtpCode` (`purpose: REGISTRATION | PASSWORD_RESET`, `attempts`, `expiresAt`, `consumedAt`, `invalidatedAt`), `PasswordResetToken`, `AuthRateLimitEvent`, `Vehicle`, `Agreement` (`agreedAmount`, `frequency: DAILY | WEEKLY | MONTHLY`, `restDays`, `dueDayOfWeek`, `dueDayOfMonth`, `effectiveFrom`, `effectiveTo`), `Person`, `Assignment` (`endDate`, `endedAt`), `DailyObligation` (`markedMissedAt`, `note`), `Payment` (`idempotencyKey`), `Adjustment` (`notifyCrew`), `Expense`, and `Notification` (`type`, `ownerId`, `personId`, `idempotencyKey`).

---

## 6. Domain Ledger Formulas

- **Effective Payment:** $\text{effectivePaid}(p) = p.\text{paidAmount} + \sum p.\text{adjustments.deltaAmount}$
- **Today's Pending:** Separate from overdue debt while `date === today` and `status === 'PENDING'`.
- **Total Vehicle Overdue Arrears:**
  $$\text{TotalVehicleArrears} = \max\left(0,\; \text{vehicle.openingArrearsBalance} + \sum_{d \in \mathcal{D}_{\text{settled/past}}} \text{expectedAmount}_d - \sum_{\text{all } p} \text{effectivePaid}(p)\right)$$
  where $\mathcal{D}_{\text{settled/past}} = \{ d < \text{today} \} \cup \{ d = \text{today} \mid \text{status}_{\text{today}} \in \{\text{'PAID'}, \text{'PARTIAL'}, \text{'MISSED'}\} \}$.
- **Net Profit ($[t_1, t_2]$):** $\sum_{p \in [t_1, t_2]} \text{effectivePaid}(p) - \sum_{e \in [t_1, t_2]} \text{expense.amount}_e$

---

## 7. Implementation Milestones & Status

- [x] **Step 1 — Scaffold, Design System, Docker & Landing Page:** Next.js 15, TypeScript, Tailwind CSS, `shadcn/ui`, `next-intl` (`sw`/`en`), fonts (`Plus Jakarta Sans`, `JetBrains Mono`), `docker-compose.yml`, and Landing Page (`/`) with interactive ledger preview.
- [x] **Step 2 — Database & Authentication (`v1.0`):** PostgreSQL + Prisma migrations, `+255...` phone normalization, `Argon2id` password auth, 6-char alphanumeric OTP registration & password recovery, `jose` 1-hour encrypted JWT sessions with `sessionVersion` invalidation, protected `/app` shell, Vitest unit/integration tests, and Playwright E2E tests.
- [x] **Step 3 — Fleet, Configurable Agreements & Crew:** Build `/app/vehicles` and `/app/vehicles/[id]` supporting vehicle status (`ACTIVE`/`MAINTENANCE`/`INACTIVE`), opening arrears balance, effective-dated hesabu agreements (`DAILY`, `WEEKLY`, `MONTHLY`), and single-active crew assignments with historical archival.
- [x] **Step 4 — Domain Ledger Engine & Daily Entry:** Implement `src/domain/ledger/*` with 100% Vitest unit test coverage and build `/app/daily`, `/app`, and `/app/arrears`.
- [x] **Step 5 — Expenses, Reports, SMS Outbox, 08:00 Reminder & PWA:** Build `/app/expenses`, `/app/reports` (CSV/PDF export), immediate + cron-retried `Notification` SMS outbox processor, 08:00 EAT consolidated owner reminder cron, `/app/settings`, PWA manifest/service worker, and full fleet E2E tests.

---

## 8. Environment Variables (`.env.example`)

```bash
DATABASE_URL="postgresql://hesabupay:hesabupay_dev@localhost:5432/hesabupay?schema=public"
AUTH_SECRET="generate-a-strong-random-secret-at-least-32-chars"
CRON_SECRET="replace-with-cron-bearer-secret"
LOGIN_MAX_ATTEMPTS="5"
LOGIN_WINDOW_MINUTES="15"
OTP_DEV_DISPLAY="true"
SMS_PROVIDER="mock" # "mock" | "beem"
BEEM_API_KEY=""
BEEM_SECRET_KEY=""
BEEM_SENDER_ID=""
```
