# Architecture migration status

## Existing functionality and destination

| Existing capability | Current implementation | Migration destination | Status |
| --- | --- | --- | --- |
| Authentication, signup, roles | NestJS JWT and role guards | NestJS auth module; React and Expo API clients | API exists; cookie sessions and MFA remain outstanding |
| Orders and status history | NestJS controller, Prisma transactions | NestJS orders module | Existing workflows retained; controller modularization remains |
| Pharmacy assignment and estimates | NestJS controller, pharmacy-scoped checks | NestJS pharmacy module and pharmacy-web | API and dedicated React workflows exist; controller modularization remains |
| Customer order entry and tracking | NestJS endpoints and customer portal | customer-web and mobile/customer | Web and Expo apps support medicine/pharmacy selection, prescription upload, order history, tracking, and estimate decisions |
| Delivery assignment and GPS | NestJS endpoints and delivery portal | delivery-web and mobile/delivery | Web and Expo apps retain assignment, status, map, profile, and filtered dashboard workflows; Android adds SecureStore, offline indication, and active-order background GPS. OTP, notifications, arrival, and pickup verification remain unsupported by the API. |
| Prescription access | PostgreSQL blobs and authorization endpoint | private storage service and authorized API endpoint | New uploads use private filesystem; legacy blobs remain readable |
| WhatsApp webhook | NestJS verification/signature checks and event record | webhook module and background worker | Event acceptance exists; parsing, media, order creation, and outbound messaging remain |
| Background jobs | In-process logger | local memory adapter / production BullMQ worker | Adapter selection and retry configuration implemented; handlers remain placeholders |
| Admin operations | NestJS endpoints and admin portal | admin-web React/Vite | Order queue/search/filter, order history and assignment, pharmacy and delivery-partner management, medicine catalog, customer lookup, date/status reports, audit log, and persisted operational notifications; exports and detailed fulfillment analytics remain outstanding |
| Pharmacy operations | NestJS endpoints and pharmacy portal | pharmacy-web React/Vite | Assigned orders, prescription access, estimates, and preparation statuses |
| Database | PostgreSQL and Prisma migrations | PostgreSQL and Prisma | Existing schema and checked-in migrations retained |

## Execution environments

Local commands use the checked-in npm workspace and the in-process `memory` jobs adapter. PostgreSQL remains the only required external local service. This adapter is not durable and is not shared across API processes.

Production Compose runs PostgreSQL, Redis, a one-shot migration service, the NestJS API, a separate BullMQ worker, and the four React web portals behind Nginx TLS. Only Nginx publishes host ports. PostgreSQL, Redis, and prescription files use named volumes. Production requires `JOB_ADAPTER=bullmq`; missing Redis configuration fails startup instead of selecting the memory adapter. Mobile Android artifacts are built separately.

New prescription uploads are written with restrictive filesystem permissions under `UPLOAD_STORAGE_PATH`. The record's random storage key is validated before resolving a path. Existing records with database blob contents remain downloadable during the transition. The PostgreSQL backup therefore remains necessary for historical files, and the prescription volume must be included in operational backups.

## Remaining migration work

- Add admin-web integration and end-to-end tests for order operations, directory/catalog management, customer lookup, and reporting.
- Add report exports and fulfillment-time/performance analytics if required by operations.
- Verify customer and delivery Expo flows end to end with seeded accounts; test background location, offline recovery, permissions, and battery impact on real devices.
- Add delivery handoff verification such as a backend-validated one-time code; the current app only records a manual confirmation.
- Split the current broad API controller into feature modules without changing route contracts or weakening access checks.
- Implement durable webhook processing, provider message/media handling, outbound notifications, and idempotent customer-order creation.
- Add the missing permission, order, webhook, retry, delivery, and storage integration tests before connecting production messaging.
- Adopt production browser sessions with CSRF protection, administrator MFA, private object-storage/key-management review, retention controls, and tested off-host restore procedures.

No database schema was changed for this migration slice, so no Prisma migration was required. Future schema changes must include a reviewed migration under `apps/api/prisma/migrations/`.
