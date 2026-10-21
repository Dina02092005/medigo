# MVP implementation notes

## Available now

- Vue 3, TypeScript, Quasar, Vite and Pinia single-page role portal.
- NestJS REST API with Swagger at `/api/docs`, class validation, Helmet, throttling, JWT login and role guards.
- PostgreSQL/Prisma normalized order, customer, pharmacy, estimates, delivery, WhatsApp event, tracking and audit models.
- Order search and pagination; pharmacy assignment; itemized estimate creation with server-calculated totals; version and expiry checks on customer decisions; status history; delivery assignment; authorized location updates; hashed expiring tracking links.
- Customer sessions are routed only to customer-authorized screens. Customers can create orders with medicines from the seeded catalog, choose an active pharmacy, and edit their saved phone/address; prescription uploads are limited to 5 MB PDF/JPG/PNG files.
- Prescription bytes are stored in PostgreSQL and downloadable only by the owning customer, an administrator, or the assigned pharmacy.
- The portal has a branded split-screen sign-in. Customers can self-register; administrators create pharmacy and delivery-partner records directly, with optional login credentials for each.
- In-process mock webhook event handling. WhatsApp webhook verify-token handshake and HMAC SHA-256 request signature validation when live mode is selected.
- Persisted per-admin notifications for customer orders, delivery dispatch/delivery exceptions, and explicit delivery-partner sign-out. The admin web polls for updates every 15 seconds; sign-out events require the partner to use the app's sign-out action.
- Local development requires PostgreSQL only; API and web app run directly with Node.js.

## Deliberate MVP limits

This repository is a development MVP, not a production medicine marketplace. The separate admin and pharmacy React/Vite applications and customer and delivery Expo apps are present. Admin web supports order search/filter/pagination and assignment, pharmacy and delivery-partner management, medicine catalog management, customer lookup, basic date/status reports, and an audit log. Legacy registration-application records are retained in the database but are no longer accepted or reviewed; new pharmacy and delivery-partner accounts are created by administrators. Admin exports, fulfillment-time/performance analytics, customer editing, production-safe cookie sessions/MFA, and admin integration/end-to-end tests remain outstanding. Other limitations include native background GPS and offline device queueing; Android signing and geolocation cleanup jobs; private object storage for prescriptions; full Meta message/media parsing, a conversation state machine, approved-template outbound messaging and retries; customer account onboarding; durable background webhook processing; and integration/end-to-end coverage for remaining workflows. Mock webhook events are recorded in PostgreSQL and logged in-process; they are not converted into orders. Do not use real prescriptions or customer health data.

## Security and business assumptions

- Access tokens are short-lived bearer JWTs held in browser local storage in this MVP. Production should move to secure, HTTP-only, same-site cookies with CSRF protection and add MFA for administrators.
- Pharmacy and delivery resource checks are performed in the API. The frontend is not treated as a security boundary.
- Prescription downloads are authenticated and scoped to the order owner, administrator, or assigned pharmacy. Files are stored in PostgreSQL for this MVP; use private object storage, encryption/key management, retention controls, and audited access before production.
- Assignment does not imply pickup. A delivery partner can record location only for an active assigned order in `IN_DELIVERY`.
- Customer tracking tokens are random, stored as SHA-256 digests and expire after a configurable period (24 hours by default).
- Seed accounts and data are synthetic. Change the demo password before any shared deployment.

## Dependency audit

The compatible audit updates moved the API to Nest 11, bcrypt 6, Vitest 5, and patched the resolved multer, qs, and js-yaml versions. `npm audit --omit=dev` still reports three high advisories through Prisma 6.19's CLI/config dependency on `deepmerge-ts` 7.1.5. npm's automatic remediation is a Prisma 7 major upgrade. This was left for a separately tested database-client migration; the Prisma CLI is declared as a development dependency, but npm still includes it in this audit graph. The workspace-wide audit also includes findings in build/test tooling.

## Live WhatsApp setup

Set `WHATSAPP_ADAPTER=meta`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_PHONE_NUMBER_ID`, and `WHATSAPP_ACCESS_TOKEN` on the server. Configure the Meta app webhook callback at `https://<domain>/api/webhooks/whatsapp`, subscribe to message events, and configure an approved template / service-window policy in Meta Business Manager. This MVP validates inbound signatures but does not yet download media or send outbound messages. The live adapter therefore remains intentionally incomplete.

## Android tracking

There is no Android APK in this MVP. For the next mobile phase, `@capgo/background-geolocation` is a reasonable candidate: its current project documentation describes Android foreground-service tracking, native HTTP posts and Capacitor 8 compatibility. Its native posts are explicitly best-effort with no on-disk queue or automatic retry, so offline buffering still needs an app-level/native implementation and device testing. Android 13+ notification permission and foreground-service configuration also need to be validated on real devices. See the [plugin documentation](https://github.com/Cap-go/capacitor-background-geolocation#readme). A Capacitor shell alone does not provide reliable background tracking. Force-stop, permission revocation, GPS loss and OS battery policies can suspend updates. Never promise uninterrupted tracking under those conditions.

## Backups and production

Before production, provision TLS at a reverse proxy/load balancer, strong generated secrets, restricted admin access, separate encrypted off-host database backups, and (after private file storage exists) separate file backups; test restores, retention and incident procedures. Add migration review and deploy reviewed SQL migrations rather than `db push` in production.
