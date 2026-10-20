# MediGo --- WhatsApp-First Medicine Delivery Management System

MediGo is a WhatsApp-first medicine ordering and delivery management
platform designed to connect customers with participating licensed
pharmacies. Customers can submit prescriptions through WhatsApp without
installing a separate application, while administrators, pharmacy staff,
and delivery partners manage their respective workflows through secure,
mobile-friendly web dashboards.

> **Project status:** Development MVP implemented; production integrations and safeguards remain.
> **Initial deployment target:** Single VPS using Docker Compose\
> **Initial chatbot approach:** Rule-based workflows, with optional
> AI-based message understanding in a later phase

------------------------------------------------------------------------

## Table of Contents

-   [Overview](#overview)
-   [Goals](#goals)
-   [Key Features](#key-features)
-   [User Roles](#user-roles)
-   [Order Workflow](#order-workflow)
-   [Proposed Technology Stack](#proposed-technology-stack)
-   [High-Level Architecture](#high-level-architecture)
-   [Data and File Storage](#data-and-file-storage)
-   [Security and Privacy](#security-and-privacy)
-   [Regulatory Considerations](#regulatory-considerations)
-   [Deployment Plan](#deployment-plan)
-   [Configuration](#configuration)
-   [Development Roadmap](#development-roadmap)
-   [Testing](#testing)
-   [Project Structure](#project-structure)
-   [Contributing](#contributing)
-   [Disclaimer](#disclaimer)

------------------------------------------------------------------------

## Overview

MediGo aims to make medicine ordering as convenient as ordering food
through a delivery platform, using WhatsApp as the primary customer
communication channel.

The system automates order intake, pharmacy assignment workflows, price
approval, notifications, and delivery updates. A central backend
coordinates the customer conversation, admin dashboard, pharmacy
dashboard, and delivery interface.

MediGo does not replace a licensed pharmacy or a qualified pharmacist.
Prescription review, dispensing decisions, and other regulated
activities must remain with appropriately authorized professionals.

## Goals

-   Allow customers to submit prescriptions through WhatsApp.
-   Automatically create trackable orders from incoming messages.
-   Let administrators assign orders to participating pharmacies.
-   Let pharmacies review prescriptions, check availability, and submit
    estimates.
-   Obtain customer approval before proceeding with the quoted order.
-   Coordinate pickup and delivery through a mobile-friendly delivery
    interface.
-   Send relevant WhatsApp status notifications.
-   Provide a secure admin dashboard for monitoring the operation.
-   Support multiple simultaneous orders without losing or duplicating
    webhook events.
-   Keep customer and prescription data accessible only to authorized
    users.

## Key Features

### WhatsApp Customer Experience

-   Receive text messages, prescription images, and supported documents.
-   Identify a customer by their WhatsApp number and associate messages
    with the correct conversation.
-   Request missing customer details and delivery information.
-   Generate a unique order ID.
-   Send price estimates and request confirmation or cancellation.
-   Send order status updates and a tracking link.
-   Support a human handover for unusual requests or customer support.

### Admin Dashboard

-   View incoming orders in real time.
-   Inspect order details and, when authorized, view prescriptions.
-   Assign or reassign orders to appropriate pharmacies.
-   Monitor pharmacy responses and customer decisions.
-   Assign delivery partners.
-   Track order progress and delivery status.
-   Manage customers, pharmacies, delivery partners, and operational
    settings.
-   Review audit records and exception queues.
-   View operational reports and order history.

### Pharmacy Dashboard

-   View only orders assigned to the pharmacy.
-   Access prescriptions for authorized order processing.
-   Review prescriptions under the pharmacy's professional procedures.
-   Record medicine availability and itemized price estimates.
-   Submit estimates to the customer through the backend.
-   View customer approval or cancellation.
-   Update preparation and pickup-readiness status.
-   Maintain relevant order history.

### Delivery Partner Interface

-   Use a mobile-friendly web interface without requiring a dedicated
    app.
-   View assigned deliveries and required pickup/delivery details.
-   Open pharmacy and customer locations in a maps application.
-   Update arrival, pickup, and delivery statuses.
-   Share GPS location while an authorized delivery is active.
-   Support appropriate delivery verification.
-   View assigned delivery history.

### Backend Automation

-   Process WhatsApp webhooks.
-   Create orders and store message/event references.
-   Queue longer-running work using background jobs.
-   Prevent duplicate order creation when webhook events are retried.
-   Send notifications and retry eligible failed jobs.
-   Enforce valid order-state transitions.
-   Notify the admin when an order is stuck or needs intervention.

------------------------------------------------------------------------

## User Roles

  -----------------------------------------------------------------------
  Role                                Main permissions
  ----------------------------------- -----------------------------------
  Customer                            Submit orders, provide required
                                      details, approve/cancel estimates,
                                      view own order and tracking
                                      information

  Administrator                       Monitor operations, assign
                                      pharmacies and delivery partners,
                                      manage permitted records and
                                      resolve exceptions

  Pharmacy staff                      Access orders assigned to their
                                      pharmacy, review prescriptions as
                                      authorized, submit availability and
                                      pricing, update preparation status

  Delivery partner                    Access assigned delivery details,
                                      update delivery status, share
                                      location while on an active
                                      delivery

  System worker                       Process queued jobs and integration
                                      events using restricted service
                                      credentials
  -----------------------------------------------------------------------

Access must be enforced by the backend for every relevant request.
Hiding a button in the frontend is not a security control.

## Order Workflow

1.  **Prescription received:** A customer sends a message and
    prescription to the official MediGo WhatsApp number.
2.  **Webhook verified:** The backend validates the incoming webhook
    according to Meta's requirements.
3.  **Order created:** The system associates the message with the
    customer, securely stores the prescription, and creates a unique
    order ID. Missing information is requested from the customer.
4.  **Admin review:** The new order appears in the admin dashboard.
5.  **Pharmacy assignment:** The admin assigns the order to an eligible
    participating pharmacy.
6.  **Prescription and availability review:** Authorized pharmacy staff
    review the prescription and check medicine availability.
7.  **Estimate submitted:** The pharmacy submits an itemized estimate.
    The backend stores the authoritative estimate and its version.
8.  **Customer decision:** The customer receives the estimate through
    WhatsApp and confirms or cancels. The backend verifies that the
    response applies to the current estimate.
9.  **Preparation:** Following customer approval and the required
    professional checks, the pharmacy prepares the order and marks it
    ready for pickup.
10. **Delivery assignment:** The admin assigns an available delivery
    partner.
11. **Pickup:** The delivery partner collects the prepared order and
    updates its status.
12. **Tracking and notifications:** The customer receives appropriate
    status messages and a tracking link.
13. **Delivery completion:** The delivery partner completes the approved
    verification procedure and marks the order delivered.
14. **Audit and retention:** Relevant events are recorded, and data is
    retained or deleted according to approved legal and operational
    policies.

Cancellations, unavailable medicines, reassignment, failed deliveries,
and customer-support cases must have explicit workflows rather than
being handled through arbitrary status edits.

## Proposed Technology Stack

The following is the proposed initial stack and can be adjusted during
implementation.

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Customer/admin/pharmacy/delivery    Vue 3, TypeScript, Quasar
  web interfaces                      

  Backend API and webhook receiver    Node.js, NestJS

  Database                            PostgreSQL

  Background jobs and queue           Redis, BullMQ

  WhatsApp integration                Official Meta WhatsApp Business
                                      Platform / Cloud API

  Prescription storage                Private VPS filesystem initially,
                                      or private S3-compatible object
                                      storage

  Maps and tracking                   Mapping provider plus browser
                                      geolocation where permission is
                                      granted

  Reverse proxy and HTTPS             Nginx

  Deployment                          Docker Compose

  Version control                     Git
  -----------------------------------------------------------------------

AI-based natural-language understanding may be added later. The initial
ordering and status workflows should use deterministic backend logic.

## High-Level Architecture

``` text
Customer on WhatsApp
        |
        v
Meta WhatsApp Business Platform
        |
        | Verified webhook events
        v
NestJS API / Webhook Receiver
        |
        +----------------------+
        |                      |
        v                      v
PostgreSQL                Redis / BullMQ
Orders, users,            Background jobs,
statuses, metadata        retries, notifications
        |                      |
        +-----------+----------+
                    |
          +---------+----------+
          |         |          |
          v         v          v
       Admin    Pharmacy    Delivery
     Dashboard  Dashboard   Interface
                    |
                    v
          Private prescription storage

External services:
- WhatsApp Cloud API
- Maps / geolocation service
- Optional payment gateway
- Optional AI API
```

Webhook processing should be fast and resilient. Long-running tasks such
as downloading files, sending notifications, and processing uploaded
documents should be queued where appropriate.

## Data and File Storage

PostgreSQL should store structured records such as:

-   Customer and role records.
-   Pharmacy and delivery partner records.
-   Orders and status history.
-   Pharmacy estimates and estimate versions.
-   Message and webhook event identifiers.
-   Prescription metadata and private storage keys.
-   Delivery assignments and location updates where necessary.
-   Audit records.

Actual prescription images and PDFs can be stored in a private directory
on the VPS during the initial phase, or in private object storage.
PostgreSQL should normally store the file reference and metadata rather
than the image bytes.

If the VPS filesystem is used:

-   Keep uploads outside the public web root.
-   Use generated storage keys rather than trusting user-provided
    filenames.
-   Validate file content and size.
-   Serve files only through an authorization-checking backend endpoint.
-   Back up files separately from the database.
-   Monitor disk usage and define retention/deletion rules.

A backup stored only on the same VPS is not sufficient protection
against server loss.

## Security and Privacy

Security is a core requirement because the system processes prescription
and delivery information.

### Required safeguards

-   Enforce authentication and backend role-based authorization.
-   Verify access to each order and file on every request.
-   Isolate pharmacy data so a pharmacy can access only authorized
    orders.
-   Restrict delivery partners to assigned delivery information.
-   Protect administrator accounts with strong authentication and, where
    possible, multi-factor authentication.
-   Verify WhatsApp webhook authenticity using Meta's documented
    signature mechanism.
-   Make webhook handling idempotent to avoid duplicate orders and
    notifications.
-   Validate all user inputs and uploaded files on the server.
-   Keep database ports private and restrict server access.
-   Store API tokens and database credentials in server-side
    secrets/environment configuration, never in frontend bundles or Git.
-   Use HTTPS for public endpoints.
-   Apply least-privilege database and service permissions.
-   Record sensitive administrative actions and relevant access events.
-   Rate-limit sensitive endpoints and monitor failures.
-   Maintain tested database and file backups.
-   Minimize GPS collection and stop active tracking when it is no
    longer needed.
-   Establish an incident-response and data-retention process.

Prescription access should be limited to authorized personnel who need
it to process the order. Delivery partners generally need
pickup/delivery information, not prescription images.

## Regulatory Considerations

Before accepting real orders, obtain qualified advice and confirm
applicable requirements with the relevant authorities in Tamil Nadu and
India.

Items to assess include:

-   Whether the platform's operating model requires any drug-sale or
    other licences.
-   Pharmacy licensing and registered-pharmacist requirements.
-   Prescription review, dispensing, and medicine-delivery rules.
-   Customer privacy, consent, data security, and retention obligations.
-   GST, invoicing, payments, and business-registration requirements.
-   WhatsApp Business Platform terms, template rules, and messaging
    policies.
-   Appropriate processes for cancellations, refunds, unavailable
    medicines, and complaints.

The exact obligations depend on the business model and how sales,
payments, dispensing, and delivery are structured. Do not assume that
being a technology marketplace automatically removes regulatory
obligations.

## Deployment Plan

### Initial VPS target

A reasonable initial deployment target is:

-   2 vCPU
-   8 GB RAM
-   100 GB NVMe storage
-   Ubuntu LTS
-   Docker Compose

This is a starting configuration, not a guaranteed capacity limit.
Capacity must be validated with realistic load tests and monitoring.

### Deployment principles

-   Run the API, worker, PostgreSQL, Redis, and reverse proxy as
    appropriately configured services.
-   Keep PostgreSQL and Redis off the public internet.
-   Expose only necessary public ports, typically HTTPS and restricted
    administrative access.
-   Configure a domain and TLS certificate.
-   Configure the Meta webhook URL and verify token/signature handling.
-   Use persistent volumes for database and required local files.
-   Back up database and uploads to separate storage.
-   Configure log rotation, health checks, restart policies, and
    monitoring.
-   Test restoration and webhook retry behavior before launch.

Do not commit production secrets or real customer prescriptions to the
repository.

## Configuration

Use environment variables or a secure secrets mechanism for
deployment-specific settings. The exact variables depend on
implementation; a future `.env.example` should document the required
names without containing real credentials.

Typical configuration categories include:

``` dotenv
# Application
NODE_ENV=development
PORT=3000
PUBLIC_BASE_URL=https://your-domain.example

# Database
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE

# Redis
REDIS_URL=redis://HOST:6379

# WhatsApp Cloud API — use server-side secrets
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_BUSINESS_ACCOUNT_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_VERIFY_TOKEN=
WHATSAPP_APP_SECRET=

# Prescription storage
UPLOAD_STORAGE_PATH=/var/medigo/uploads
MAX_UPLOAD_SIZE_MB=15

# Maps provider — optional
MAPS_API_KEY=
```

These are illustrative placeholders, not a complete production
configuration. Never commit real tokens, passwords, API keys, or
customer data. Configure upload limits and supported file types
according to the implementation and provider constraints.

## Development Roadmap

### Phase 1 --- Foundation

-   Set up repository, frontend, backend, PostgreSQL, and Docker
    Compose.
-   Implement authentication and role-based permissions.
-   Define database models and order state transitions.

### Phase 2 --- WhatsApp intake

-   Configure Meta Cloud API and webhook verification.
-   Receive messages and supported prescription files.
-   Store files privately.
-   Create orders idempotently and show them in the admin dashboard.

### Phase 3 --- Pharmacy workflow

-   Implement pharmacy accounts and access isolation.
-   Build prescription review, availability, and estimate submission.
-   Implement estimate versioning and customer approval/cancellation.

### Phase 4 --- Delivery workflow

-   Build delivery partner interface and assignment.
-   Implement pickup/delivery status updates.
-   Add permission-controlled location sharing and customer tracking.

### Phase 5 --- Reliability and operations

-   Add background queues, retry policies, monitoring, and audit logs.
-   Implement exception handling, cancellation, reassignment, and
    reports.
-   Configure backups and test restoration.

### Phase 6 --- Pre-launch checks

-   Complete security and permission testing.
-   Load-test concurrent webhook events and order creation.
-   Validate WhatsApp templates, billing, and business settings.
-   Confirm regulatory readiness and pharmacy onboarding.
-   Run a limited pilot before wider rollout.

## Testing

At minimum, test:

-   Simultaneous incoming WhatsApp events.
-   Duplicate and delayed webhook delivery.
-   Failed file downloads and retry behavior.
-   Unauthorized access to another customer's order or prescription.
-   Pharmacy access to orders assigned to other pharmacies.
-   Delivery partner access to unassigned deliveries.
-   Price changes and stale customer confirmations.
-   Cancellation and unavailable-medicine workflows.
-   Database/Redis outages and recovery.
-   Large or malformed uploads.
-   Tracking-link expiration and location-access restrictions.
-   Backup restoration and disk-space alerts.
-   Realistic concurrent-user load and response times.

Use synthetic or properly anonymized data in development and testing.

## Project Structure

A possible repository layout:

``` text
medigo/
├── apps/
│   ├── web/                 # Vue 3 + Quasar dashboards
│   └── api/                 # NestJS API and webhook handlers
├── workers/                 # Background job processors
├── packages/
│   └── shared/              # Shared types and validation schemas
├── infrastructure/
│   ├── docker/              # Docker-related configuration
│   └── nginx/               # Reverse-proxy configuration
├── docs/                    # Architecture, workflows, API notes
├── .env.example             # Placeholder configuration only
├── docker-compose.yml
└── README.md
```

This is a proposed structure; it can be adapted to the repository as
development progresses.

## Contributing

1.  Create a feature branch from the agreed development branch.
2.  Keep changes focused and document important workflow changes.
3.  Add tests for business rules, permissions, and webhook handling.
4.  Never commit secrets, real prescriptions, or personal customer data.
5.  Open a pull request and review it before merging.
6.  Update the documentation when an API or order workflow changes.

## Disclaimer

MediGo is a proposed software platform, not a substitute for licensed
pharmacy operations or professional medical judgment. No prescription
should be approved or dispensed solely by an AI system. Production
launch depends on appropriate pharmacy participation, regulatory review,
secure implementation, and operational testing.

## Running the development MVP

The repository includes a NestJS API, Prisma schema, Quasar/Vue operations portal, BullMQ mock worker, and an optional Docker Compose stack. Docker is not required: the API can connect to PostgreSQL and Redis running directly on your computer. See [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) for the implemented scope and critical gaps. This build uses synthetic demo data only and is not ready to process real prescriptions.

### Prerequisites

- Node.js 22 LTS and npm 10 or later.
- PostgreSQL and Redis installed and running locally. Docker Compose is optional.
- Copy `.env.example` to `.env` and replace the development secrets before sharing the environment.

### Configure local PostgreSQL and Redis

Create the development database and user in PostgreSQL. In PowerShell, connect as your PostgreSQL administrator:

```powershell
psql -U postgres
```

Then run these SQL statements at the `psql` prompt:

```sql
CREATE ROLE medigo WITH LOGIN PASSWORD 'medigo_dev_only';
CREATE DATABASE medigo OWNER medigo;
```

If the `medigo` role already exists, use `ALTER ROLE medigo WITH LOGIN PASSWORD 'medigo_dev_only';` instead of `CREATE ROLE`.

Start the Redis service locally and make sure it accepts connections at `localhost:6379`. In `.env`, set `DATABASE_URL` to the PostgreSQL user, password, and database you created, and set `REDIS_URL=redis://localhost:6379`.

### Install and run without Docker

```powershell
Copy-Item .env.example .env
npm install
npm run db:setup
npm run dev:all
```

This starts the API, web app, and queue worker together. The portal opens at <http://localhost:5173>; the API is at <http://localhost:3000/api> and Swagger is at <http://localhost:3000/api/docs>. Press Ctrl+C to stop all three. The synthetic admin account is `admin@medigo.local` / `ChangeMe123!`; change or remove it before any shared deployment. PostgreSQL and Redis must already be running locally, and their connection URLs must be set in `.env`.

### Optional Docker Compose setup

After configuring `.env`, `docker compose up --build` starts PostgreSQL, Redis, API, worker, and static web portal on port 8080. PostgreSQL and Redis are available only to the Compose services. HTTPS and domain termination must be configured at a production reverse proxy or load balancer; this Compose file is not an HTTPS deployment.

### Build and tests

```powershell
npm run build
npm test
```

Automated tests cover order transition rules and frontend utilities. Database-backed API integration tests and browser end-to-end tests remain to be added. No Android APK is included in this MVP.

### External setup

Mock WhatsApp mode is the default. The webhook handshake endpoint is `/api/webhooks/whatsapp`; live signature validation uses `WHATSAPP_APP_SECRET`. A Meta app, phone-number ID, access token, webhook subscriptions, approved templates, service-window compliance, and outbound Cloud API adapter are still required before live messaging. Maps, payments, and Android background GPS are not connected.
# medigo
