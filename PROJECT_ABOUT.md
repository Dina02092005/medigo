# MediGo — AI Context & Project Overview

> **Purpose of this document:** Self-contained technical reference for feeding into an AI assistant so it immediately understands the MediGo repository, architecture, domain workflows, database rules, and development commands.

---

## 1. What MediGo Is

**MediGo** is a full-stack medicine ordering, prescription verification, pharmacy quotation, and doorstep delivery management platform (with WhatsApp-first intake foundations and home-nursing booking support). It connects **Customers**, **Licensed Pharmacies**, **Delivery Partners**, and **Platform Administrators** across dedicated web portals, mobile apps, and a central NestJS API backed by PostgreSQL.

- **Status:** Active development MVP.
- **Currency & Locale Defaults:** `INR`, default region Tamil Nadu / Chennai (e.g., Adyar, Besant Nagar).
- **Important Domain Rule:** MediGo coordinates workflows; prescription verification and dispensing decisions remain with authorized pharmacy/admin personnel. Backend API endpoints enforce all authorization and state transitions (never rely on frontend UI hiding).

---

## 2. Monorepo Layout & Workspaces

Configured via npm workspaces in `package.json` (with `pnpm-workspace.yaml` also present):

| Workspace / Path | Package Name | Tech Stack | Dev Port | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `apps/api` | `@medigo/api` | NestJS 11, Prisma 6.19, PostgreSQL, BullMQ/Redis, Swagger, Jest | `3000` (standalone) or `3001` (behind `dev:all` proxy) | Central REST API (`/api`), Swagger (`/api/docs`), auth/RBAC, order state machine, dispatch, settlements, webhooks, background worker |
| `apps/admin-web` | `@medigo/admin-web` | React 19, TypeScript, Vite 6, Leaflet, `xlsx`, `jspdf` | `5173` (`/admin` via proxy) | Operations portal: order review/routing, margin & delivery pricing, pharmacy/delivery/nurse masters, service areas, financials/payouts/refunds, audit logs, security sessions |
| `apps/pharmacy-web` | `@medigo/pharmacy-web` | React 19, TypeScript, Vite 6, React Router 6 | `5174` (`/pharmacy` via proxy) | Pharmacy workspace: assigned prescription requests, itemized quotation builder, preparation & pickup readiness, settlements/bills, reports |
| `apps/customer-web` | `@medigo/customer-web` | React 19, TypeScript, Vite 6, Google Maps JS API Loader | `5176` (`/customer` via proxy) | Customer portal: medicine catalog & cart, prescription upload, preferred pharmacy selection, estimate review/approval, checkout, live delivery tracking, 6-digit delivery code |
| `apps/delivery-web` | `@medigo/delivery-web` | React 19, TypeScript, Vite 6 | `5177` (`/delivery` via proxy) | Delivery partner web portal: registration, availability toggle, 30s priority offers & open pool, pickup/delivery status, OTP completion, earnings/payouts, support |
| `apps/mobile/customer` | `@medigo/customer-mobile` | Expo SDK 58, React Native 0.88, React 19.3, `react-native-maps` | Expo / Metro | Customer Android/mobile app |
| `apps/mobile/delivery` | `@medigo/delivery-mobile` | Expo SDK 58, React Native 0.88, TanStack Query, Expo Location & TaskManager | Expo / Metro | Delivery partner Android/mobile app with background GPS tracking during `IN_DELIVERY` |
| `packages/shared-types` | `@medigo/shared-types` | TypeScript | — | Shared `OrderStatus` constants, `formatWorkflowStatus` mapper, quotation/admin-pricing/payment payload types |
| `apps/shared-assets` | — | SVG / CSS | — | Shared card background assets for web portals |
| `scripts/` | — | Node `.mjs` / PowerShell `.ps1` | — | `dev-all.mjs` (unified reverse proxy on `:3000`), `dev-portals.mjs`, `ensure-db.mjs`, `start-db.ps1` |
| `infrastructure/` | — | Docker, Nginx | `80` / `443` | Production Dockerfiles (`api.Dockerfile`, `web.Dockerfile`) and Nginx reverse proxy config |

---

## 3. Roles & Access Control (`Role` enum)

Enforced globally via `JwtGuard` and `RolesGuard` in `apps/api/src/app.module.ts` & `apps/api/src/auth.ts`:

1. **`ADMIN`**: Full operational oversight, prescription/quotation verification, margin/delivery fee pricing, pharmacy & delivery partner approval/verification, manual dispatch override, refunds, pharmacy bills/payouts, delivery payouts/disputes, service areas, medicine catalog, customer lookup, audit log, session revocation.
2. **`PHARMACY`**: Scoped to orders assigned to their `pharmacyId`. Views prescriptions, marks unavailable or submits itemized retail/discount quotations, prepares orders, marks ready for pickup, handles returned packages, views pharmacy bills/settlements.
3. **`DELIVERY`**: Scoped to `deliveryPartnerId`. Registers with email OTP & encrypted identity/PAN/license docs, toggles availability, accepts/declines 30-second offers or claims open-pool orders, updates arrival/pickup/failure/return, verifies customer's 6-digit OTP on delivery, streams GPS coordinates, tracks earnings & disputes.
4. **`CUSTOMER`**: Self-registers, manages saved addresses, browses medicines/pharmacies, creates orders / uploads prescriptions (PDF/JPG/PNG), approves/rejects estimates, completes payment selection (`UPI`, `CARD`, `NET_BANKING`, `COD`, `WALLET`), views live tracking & delivery OTP, cancels orders, submits support tickets.
5. **`HOME_NURSE`**: Present in Prisma schema (`HomeNurse`, `NursingBooking`, `HomeNurseServiceArea`) for home-nursing bookings managed via admin workflows.

---

## 4. Core Order & Quotation Workflow

Orders move through deterministic backend-enforced transitions (`OrderStatus` in `apps/api/prisma/schema.prisma` and `packages/shared-types/src/index.ts`):

1. **Intake (`PRESCRIPTION_SUBMITTED` / `NEW` / `ADMIN_REVIEW` / `NEEDS_DETAILS`):**
   - Customer uploads a prescription (and/or selects catalog medicines) and optionally indicates a preferred pharmacy.
   - Prescription files (`PrescriptionFile`) are validated (up to configured upload limit; web customer flow enforces 5 MB PDF/JPG/PNG) and stored under `UPLOAD_STORAGE_PATH` (with legacy `Bytes?` fallback in PostgreSQL), downloadable only by owning customer, assigned pharmacy, or admin.
2. **Pharmacy Assignment (`PHARMACY_ASSIGNED` / `ASSIGNED` / `AWAITING_PHARMACY_QUOTATION` / `REVIEWING`):**
   - Order is routed to an active pharmacy (`PharmacyAssignment`).
   - If the pharmacy cannot fulfill, it marks `PHARMACY_UNAVAILABLE` / `UNAVAILABLE`.
3. **Pharmacy Quotation & Admin Pricing (`QUOTATION_RECEIVED` -> `ADMIN_APPROVED_QUOTATION` / `AWAITING_CUSTOMER_APPROVAL` / `ESTIMATED`):**
   - Pharmacy submits itemized `Estimate` + `EstimateItem` rows (retail price, `partnerDiscountPercent`, `partnerPrice`, availability).
   - Admin reviews, sets `platformMargin`, `deliveryCharge`, `customerMedicinePrice`, and `finalTotal` (`customerTotal`), then sends the approved quotation to the customer.
4. **Customer Decision & Payment (`CUSTOMER_APPROVED` / `APPROVED` -> `PAYMENT_PENDING` -> `PAYMENT_SUCCESSFUL` / `PAYMENT_FAILED` / `CUSTOMER_REJECTED`):**
   - Backend validates estimate version and expiry on customer approval/rejection (`CustomerDecision`).
   - Customer proceeds with online payment or COD (`COD_PENDING`).
5. **Preparation (`PREPARING` -> `READY_FOR_PICKUP` / `READY`):**
   - Pharmacy confirms preparation and marks the package ready for pickup, publishing it to delivery dispatch.
6. **Delivery Dispatch & Handover (`WAITING_FOR_DELIVERY_PARTNER` -> `DELIVERY_ACCEPTED` -> `PICKED_UP` -> `OUT_FOR_DELIVERY` / `IN_DELIVERY`):**
   - `DeliveryDispatchService` sequentially offers the order to eligible available partners in the delivery area with a **30-second** acceptance window before advancing, plus an open pool for unclaimed ready orders and admin priority override.
   - Supports temperature-control flags (`requiresTemperatureControl`), `packageIntegrityConfirmed`, and `handoverTemperature`.
7. **Verification & Completion (`DELIVERED` or `FAILED_DELIVERY`):**
   - Completing delivery requires a server-verified **6-digit OTP** (`DeliveryVerification` stores salted hash + encrypted code, 10-minute expiry, max 5 attempts). Customer retrieves the code in the customer app while out for delivery.
   - Failed deliveries record a `DeliveryAttempt` with reason/outcome; returned/damaged packages (`RETURNED_TO_PHARMACY`) require pharmacy disposition before redispatch.
8. **Cancellations & Refunds (`CANCELLED`, `ADMIN_REJECTED`, `REFUND_PENDING`, `REFUNDED`):**
   - Explicit cancellation and admin refund tracking endpoints.

---

## 5. Financial & Settlement Models

- **Pharmacy Settlements:** `PharmacyBill` (grouped bill numbers), `PharmacySettlementRecord` (per-order payments), and `PharmacyPayout` (balance snapshots, payment method, balance reminders).
- **Delivery Earnings & Payouts:** `DeliveryEarning` (created per verified completed delivery when `DELIVERY_EARNING_PER_COMPLETED_ORDER` is set, defaulting to `PENDING_MANUAL_SETTLEMENT`), `DeliveryPayout`, and `DeliveryEarningsDispute`.

---

## 6. Database & Prisma Architecture (`apps/api/prisma/schema.prisma`)

PostgreSQL via Prisma (`@prisma/client` 6.19.3). Key models:
- **Identity & Auth:** `User`, `AuthSession` (revokable JWT sessions with `jti`, IP, user-agent), `RegistrationApplication`, `EmailVerification`
- **Actors & Areas:** `Customer`, `Address`, `Pharmacy`, `DeliveryPartner`, `HomeNurse`, `ServiceArea`, `PharmacyServiceArea`, `DeliveryPartnerServiceArea`, `HomeNurseServiceArea`
- **Catalog & Orders:** `Medicine`, `Order`, `OrderItem`, `PrescriptionFile`, `OrderStatusHistory`, `PharmacyAssignment`, `Estimate`, `EstimateItem`, `CustomerDecision`
- **Delivery & Tracking:** `DeliveryAssignment`, `DeliveryVerification`, `DeliveryAttempt`, `DeliveryLocation`, `TrackingToken` (SHA-256 expiring public tracking tokens)
- **Finance:** `PharmacyBill`, `PharmacySettlementRecord`, `PharmacyPayout`, `DeliveryEarning`, `DeliveryPayout`, `DeliveryEarningsDispute`
- **Comms & Audit:** `Conversation`, `WhatsAppMessage`, `WebhookEvent`, `Notification`, `AdminNotification`, `CustomerNotification`, `PharmacyNotification`, `DeliveryPartnerNotification`, `PushSubscription`, `CustomerSupportMessage`, `DeliveryPartnerSupportTicket`, `DeliveryPartnerSupportAttachment`, `AuditLog`
- **Nursing:** `NursingBooking`

### Strict Prisma Rules (from `AGENTS.md`)
- **NEVER use `prisma db push`** under any circumstances.
- All schema changes in `apps/api/prisma/schema.prisma` **must** use `npm run db:migrate` to create a reviewed SQL migration under `apps/api/prisma/migrations/` and keep `schema.prisma` and migrations synchronized.
- Apply committed migrations with `npm run prisma:migrate:deploy --workspace @medigo/api`.
- Do not touch `schema.prisma` for UI-only or non-schema API tasks.

---

## 7. Backend API Details (`apps/api/src/`)

- `main.ts`: Global prefix `/api`, Swagger at `/api/docs`, Helmet (`crossOriginResourcePolicy: 'cross-origin'`), CORS, `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, 15 MB JSON/URL-encoded body limit.
- `app.controller.ts` & `app.module.ts`: Primary REST controller (currently monolithic) + global `ThrottlerGuard` (120 req/min default, tighter route limits on OTP/auth), `JwtGuard`, `RolesGuard`.
- Key services:
  - `prisma.service.ts`: Database client.
  - `onboarding-data.service.ts`: AES-256-GCM encryption/decryption for sensitive fields (PAN, identity doc refs, driving licenses) using `ONBOARDING_DATA_KEY` (base64 32-byte key).
  - `prescription-storage.service.ts`: Safe storage-key generation and private filesystem reads/writes under `UPLOAD_STORAGE_PATH`.
  - `delivery-dispatch.service.ts`: Area-matched sequential 30s offer dispatch and pool fallback.
  - `jobs.service.ts` & `worker.ts`: `memory` adapter locally (no Redis needed) or `bullmq` + Redis in production (`JOB_ADAPTER=bullmq`).
  - `outbound-otp.service.ts`: Email OTP and approval emails via Nodemailer (Gmail SMTP in production/config).
  - `partner-messaging.service.ts` & `push-notification.service.ts`: Persisted notifications and push subscription support.

---

## 8. Running, Building & Testing

### Unified Local Development (Recommended)
```bash
# 1. First-time DB setup (ensures PostgreSQL, generates Prisma client, runs migrations, seeds data)
npm run db:setup

# 2. Start unified reverse proxy + API + all 4 web portals on http://localhost:3000
npm run dev:all
```
Unified URLs under `http://localhost:3000`:
- `/` — Portal launcher index
- `/admin` — Admin Web (`:5173`)
- `/pharmacy` — Pharmacy Web (`:5174`)
- `/customer` — Customer Web (`:5176`)
- `/delivery` — Delivery Web (`:5177`)
- `/api` & `/api/docs` — NestJS API (`:3001` behind proxy)

### Individual Commands
- `npm run dev:portals` — Starts API + all 4 web apps directly on their native ports (`3000`, `5173`, `5174`, `5176`, `5177`).
- `npm run dev:customer-mobile` / `npm run dev:delivery-mobile` — Start Expo dev servers.
- `npm run build` — Builds all workspaces (`tsc --noEmit && vite build` / `nest build`).
- `npm test` — Runs workspace tests (`apps/api` uses Jest `--runInBand`; root has `vitest.config.mjs`).
- `npm run typecheck:mobile` — Typechecks both Expo mobile apps.

### Production (`docker-compose.yml`)
Runs `postgres:16-alpine`, `redis:7-alpine`, one-shot `migrate`, `api`, `worker`, and `web` (Nginx serving built portals + proxying `/api` on ports `80`/`443`). Requires `NODE_ENV=production`, `JOB_ADAPTER=bullmq`, `WHATSAPP_ADAPTER=meta`, `JWT_SECRET` (>= 32 chars), `ONBOARDING_DATA_KEY`, and SMTP credentials.

### Local Seed Accounts (`apps/api/prisma/seed.ts`)
Synthetic dev credentials (password for all: `ChangeMe123!`):
- **Admin:** `admin@medigo.local`
- **Pharmacy (Apollo Pharmacy, Adyar):** `pharmacy@medigo.local`
- **Customer (Priya Raman, Adyar):** `customer@medigo.local`
- **Delivery (Sanjay Kumar):** `delivery@medigo.local` (plus `ramesh.delivery@medigo.local`, `vikram.delivery@medigo.local`)

---

## 9. Key Conventions for Any AI Working on This Repo

1. **Check `packages/shared-types/src/index.ts` and portal-local `order-statuses.ts`** before modifying status badges, labels, or filters — legacy (`ASSIGNED`, `ESTIMATED`, `APPROVED`, `READY`, `IN_DELIVERY`) and expanded (`PHARMACY_ASSIGNED`, `AWAITING_CUSTOMER_APPROVAL`, `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`, etc.) enum values coexist for backward compatibility.
2. **Preserve backend authorization checks** in `apps/api/src/app.controller.ts` — always verify `principal(req)` role and entity ownership (`pharmacyId`, `customerId`, `deliveryPartnerId`).
3. **Never run `prisma db push`** — follow the `AGENTS.md` migration workflow.
4. **Keep UI edits scoped** — `admin-web`, `pharmacy-web`, `customer-web`, and `delivery-web` each maintain their own `src/` pages and CSS (`dashboard.css` / `customer.css` / `portals.css`). Always run `npm run build --workspace @medigo/<workspace>` after editing a portal.
