# Graph Report - medigo  (2026-10-24)

## Corpus Check
- 147 files · ~430,610 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 14 file(s) not represented in the graph (top: .css 6, (none) 2, .Dockerfile 2)

## Summary
- 1375 nodes · 2575 edges · 101 communities (74 shown, 13 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 39 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- API Endpoints & Routing
- Customer Web UI Icons
- Pharmacy Portal Operations
- API DTOs & Validation
- Delivery Web Portal
- Customer Mobile Icons
- Customer Mobile Icons
- Customer Mobile App
- Database Migrations & Schema
- API Dependencies & Setup
- Workspace Build Scripts
- Admin Dashboard Views
- Workspace Build Scripts
- Delivery Web Portal
- Customer Mobile App
- Delivery Mobile App
- Workspace Build Scripts
- Admin Dashboard Views
- Workspace Build Scripts
- Admin Network Operations
- Database Migrations & Schema
- Backend API Services
- API Dependencies & Setup
- Customer Web Portal
- Admin Web Application
- Customer Web Portal
- Delivery Web Portal
- Pharmacy Web Portal
- Admin Network Operations
- Backend API Services
- Delivery Mobile App
- API Dependencies & Setup
- API Dependencies & Setup
- Backend API Services
- Backend API Services
- Backend API Services
- Delivery Mobile App
- Database Migrations & Schema
- Delivery Mobile App
- Delivery Mobile App
- Packages Shared Types Module
- Backend API Services
- Customer Mobile App
- Scripts Ensure Db Module
- API Endpoints & Routing
- Backend API Services
- Backend API Services
- System Architecture & Docs
- Package Module
- Admin Web Application
- Database Migrations & Schema
- Database Migrations & Schema
- Database Migrations & Schema
- Backend API Services
- Backend API Services
- Package Allowscripts Module
- Package Overrides Module
- Customer Mobile App
- Customer Mobile App
- Delivery Mobile App
- Delivery Mobile App
- Packages Shared Types Module
- Database Migrations & Schema
- Customer Mobile App
- Customer Mobile App
- Delivery Mobile App
- Package Dependencies Module
- Admin Dashboard Views
- Database Migrations & Schema
- Database Migrations & Schema
- Database Migrations & Schema
- Database Migrations & Schema
- Backend API Services
- Backend API Services
- Customer Web Portal
- Delivery Mobile App
- Delivery Mobile App
- Delivery Mobile App
- Scripts Dev All Module
- Scripts Dev Portals Module
- Admin Web Application
- Backend API Services
- Delivery Mobile App
- Pharmacy Web Portal
- Database Migrations & Schema
- System Architecture & Docs
- Emailverification Module

## God Nodes (most connected - your core abstractions)
1. `AppController` - 105 edges
2. `Roles()` - 82 edges
3. `principal` - 62 edges
4. `DeliveryPortal()` - 24 edges
5. `scripts` - 23 edges
6. `DashboardApp()` - 22 edges
7. `App()` - 21 edges
8. `CustomerPortal()` - 20 edges
9. `"Order"` - 18 edges
10. `DashboardApp()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `JWT Authentication and Role Guards` --implements--> `MediGo Platform`  [INFERRED]
  docs/IMPLEMENTATION.md → README.md
- `6-Digit Customer Delivery Completion Code` --conceptually_related_to--> `Delivery Partner Workflow`  [INFERRED]
  docs/IMPLEMENTATION.md → README.md
- `Delivery Partner Earnings Ledger` --conceptually_related_to--> `Delivery Partner Workflow`  [INFERRED]
  docs/IMPLEMENTATION.md → README.md
- `Prisma Migration Enforcement Rule` --rationale_for--> `PostgreSQL Container Setup`  [INFERRED]
  AGENTS.md → docker-compose.yml
- `Reports()` --calls--> `formatOrderStatus()`  [EXTRACTED]
  apps/admin-web/src/pages/AdminOperations.tsx → apps/admin-web/src/services/order-statuses.ts

## Import Cycles
- None detected.

## Communities (101 total, 13 thin omitted)

### Community 0 - "API Endpoints & Routing"
Cohesion: 0.08
Nodes (17): AppController, normalizePartnerPhone(), principal, Public(), Roles(), Body, Controller, Delete (+9 more)

### Community 1 - "Customer Web UI Icons"
Cohesion: 0.05
Nodes (87): Activity(), AlertTriangle(), ArrowRight(), Bandage(), Bell(), Building2(), Check(), CheckCircle2() (+79 more)

### Community 2 - "Pharmacy Portal Operations"
Cohesion: 0.05
Nodes (53): AdminOperations(), AuditEvent, AuditLog(), load(), Customer, CustomerDirectory(), DirectoryRecord, Medicine (+45 more)

### Community 3 - "API DTOs & Validation"
Cohesion: 0.12
Nodes (57): AssignDto, CheckoutOrderDto, CreateAddressDto, CreateCustomerOrderDto, CreateDeliveryPartnerDto, CreateDisputeDto, CreateOrderDto, CreatePayoutDto (+49 more)

### Community 4 - "Delivery Web Portal"
Cohesion: 0.08
Nodes (37): dateTime(), DeliveryNotification, DeliveryPortal(), completeHandoverPickup(), confirmAssignmentStage(), decideAssignment(), load(), loadSupportTickets() (+29 more)

### Community 5 - "Customer Mobile Icons"
Cohesion: 0.05
Nodes (36): Activity(), Bandage(), Bell(), Check(), CheckCircle2(), ChevronDown(), ChevronRight(), ClipboardList() (+28 more)

### Community 6 - "Customer Mobile Icons"
Cohesion: 0.06
Nodes (32): Address, apiBase, CATEGORIES, CustomerNotification, DEFAULT_ADDRESSES, DeliveryAssignment, DeliveryLocation, DeliveryPartner (+24 more)

### Community 7 - "Customer Mobile App"
Cohesion: 0.06
Nodes (30): dependencies, expo, expo-build-properties, expo-constants, expo-document-picker, expo-secure-store, react, react-native (+22 more)

### Community 8 - "Database Migrations & Schema"
Cohesion: 0.13
Nodes (28): "Address", Address_customerId_idx, "AuditLog", AuditLog_resourceType_resourceId_createdAt_idx, "CustomerDecision", CustomerDecision_orderId_estimateId_key, "Estimate", Estimate_orderId_version_key (+20 more)

### Community 9 - "API Dependencies & Setup"
Cohesion: 0.07
Nodes (26): dotenv, @nestjs/common, @nestjs/core, @nestjs/platform-express, typescript, name, private, version (+18 more)

### Community 10 - "Workspace Build Scripts"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 11 - "Admin Dashboard Views"
Cohesion: 0.12
Nodes (19): clearStoredAuth(), DashboardApp(), downloadPrescription(), login(), markAllNotificationsRead(), mutate(), navigateToPage(), openNotification() (+11 more)

### Community 12 - "Workspace Build Scripts"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 13 - "Delivery Web Portal"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 14 - "Customer Mobile App"
Cohesion: 0.11
Nodes (14): api(), App(), decideEstimate(), handleCancelRequest(), handleConfirmCheckout(), handleLoginSuccess(), loadData(), removePrescription() (+6 more)

### Community 15 - "Delivery Mobile App"
Cohesion: 0.09
Nodes (17): App(), C, DeliveryNotification, DisputeRecord, EarningsRecord, EarningsStatus, Filter, mascot (+9 more)

### Community 16 - "Workspace Build Scripts"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 17 - "Admin Dashboard Views"
Cohesion: 0.13
Nodes (19): adminInternalPages, AdminNotification, AdminOverview(), adminPages, Choice, openOrder(), Order, OrderFilters (+11 more)

### Community 18 - "Workspace Build Scripts"
Cohesion: 0.09
Nodes (23): scripts, android:customer, android:delivery, build, db:generate, db:migrate, db:seed, db:setup (+15 more)

### Community 19 - "Admin Network Operations"
Cohesion: 0.19
Nodes (17): AuditLog(), load(), DeliverySupport(), update(), MedicineCatalog(), save(), toggleActive(), NetworkDirectory() (+9 more)

### Community 20 - "Database Migrations & Schema"
Cohesion: 0.18
Nodes (18): "DeliveryEarning", DeliveryEarning_orderId_key, DeliveryEarning_partnerId_createdAt_idx, DeliveryEarning_partnerId_status_idx, DeliveryEarning_payoutId_idx, "DeliveryEarningsDispute", DeliveryEarningsDispute_earningId_idx, DeliveryEarningsDispute_partnerId_status_createdAt_idx (+10 more)

### Community 21 - "Backend API Services"
Cohesion: 0.11
Nodes (18): compilerOptions, allowSyntheticDefaultImports, declaration, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, incremental, module (+10 more)

### Community 22 - "API Dependencies & Setup"
Cohesion: 0.11
Nodes (18): dependencies, bcrypt, bullmq, class-transformer, class-validator, dotenv, helmet, @nestjs/common (+10 more)

### Community 23 - "Customer Web Portal"
Cohesion: 0.16
Nodes (10): CustomerPortal(), decideEstimate(), handleAuth(), handleCancelRequest(), handleConfirmCheckout(), loadData(), removePrescription(), submitMedicineRequest() (+2 more)

### Community 24 - "Admin Web Application"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 25 - "Customer Web Portal"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 26 - "Delivery Web Portal"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 27 - "Pharmacy Web Portal"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 28 - "Admin Network Operations"
Cohesion: 0.12
Nodes (11): AddMedicinePage(), AdminOperations(), AuditEvent, Customer, CustomerDirectory(), DeliverySupportTicket, DirectoryRecord, Medicine (+3 more)

### Community 29 - "Backend API Services"
Cohesion: 0.18
Nodes (5): JwtGuard, RolesGuard, Injectable, OnboardingDataService, @nestjs/jwt

### Community 30 - "Delivery Mobile App"
Cohesion: 0.12
Nodes (15): dotenv, expo, expo-build-properties, expo-constants, expo-secure-store, react, react-native, @types/react (+7 more)

### Community 31 - "API Dependencies & Setup"
Cohesion: 0.14
Nodes (14): devDependencies, jest, @nestjs/cli, @nestjs/schematics, @nestjs/testing, prisma, ts-jest, ts-node (+6 more)

### Community 32 - "API Dependencies & Setup"
Cohesion: 0.14
Nodes (14): scripts, build, dev, predev, preprisma:migrate, preprisma:migrate:deploy, preprisma:seed, prisma:generate (+6 more)

### Community 33 - "Backend API Services"
Cohesion: 0.20
Nodes (5): PushDeliveryResult, PushMessage, PushNotificationProvider, PushNotificationService, Injectable

### Community 34 - "Backend API Services"
Cohesion: 0.21
Nodes (6): BullMq, BullQueue, BullWorker, JobsService, Injectable, WebhookJob

### Community 35 - "Backend API Services"
Cohesion: 0.21
Nodes (5): OtpDeliveryResult, OutboundOtpService, SmsOtpProvider, Injectable, WhatsAppOtpProvider

### Community 36 - "Delivery Mobile App"
Cohesion: 0.23
Nodes (7): dateTime(), DeliveryApp(), signOut(), stopTracking(), label(), OrderCard(), text()

### Community 37 - "Database Migrations & Schema"
Cohesion: 0.24
Nodes (9): "User", User_customerId_key, User_deliveryPartnerId_key, User_email_key, "RegistrationApplication", RegistrationApplication_status_createdAt_idx, RegistrationApplication_userId_key, "AdminNotification" (+1 more)

### Community 38 - "Delivery Mobile App"
Cohesion: 0.18
Nodes (10): package, permissions, expo, android, name, orientation, plugins, scheme (+2 more)

### Community 39 - "Delivery Mobile App"
Cohesion: 0.18
Nodes (11): dependencies, expo, expo-build-properties, expo-constants, expo-location, expo-secure-store, expo-task-manager, react (+3 more)

### Community 40 - "Packages Shared Types Module"
Cohesion: 0.18
Nodes (10): DISPUTE_REASONS, DISPUTE_STATUSES, DisputeReason, DisputeStatus, ORDER_STATUSES, OrderStatus, PAYOUT_STATUSES, PayoutStatus (+2 more)

### Community 42 - "Customer Mobile App"
Cohesion: 0.20
Nodes (9): package, expo, android, name, orientation, plugins, scheme, slug (+1 more)

### Community 43 - "Scripts Ensure Db Module"
Cohesion: 0.33
Nodes (9): __dirname, __filename, getDatabaseConfig(), isPortOpen(), main(), probePort(), rootDir, startLocalPostgres() (+1 more)

### Community 44 - "API Endpoints & Routing"
Cohesion: 0.22
Nodes (3): PrismaService, Injectable, Optional

### Community 45 - "Backend API Services"
Cohesion: 0.25
Nodes (5): AppModule, Module, helmet, @nestjs/swagger, reflect-metadata

### Community 47 - "System Architecture & Docs"
Cohesion: 0.22
Nodes (9): AES-256-GCM PII Data Encryption, 6-Digit Customer Delivery Completion Code, Delivery Partner Earnings Ledger, JWT Authentication and Role Guards, Admin Management Workflow, Delivery Partner Workflow, MediGo Platform, Pharmacy Workspace Workflow (+1 more)

### Community 48 - "Package Module"
Cohesion: 0.22
Nodes (8): @nestjs/common, @nestjs/core, @nestjs/platform-express, name, private, version, workspaces, js-yaml

### Community 49 - "Admin Web Application"
Cohesion: 0.29
Nodes (4): AdminSignInPage(), requestResetCode(), sendResetCode(), AdminSignInPageProps

### Community 50 - "Database Migrations & Schema"
Cohesion: 0.36
Nodes (7): "Customer", Customer_phone_key, "CustomerNotification", CustomerNotification_customerId_readAt_createdAt_idx, "CustomerSupportMessage", CustomerSupportMessage_customerId_createdAt_idx, Medicine_category_active_idx

### Community 51 - "Database Migrations & Schema"
Cohesion: 0.32
Nodes (7): "DeliveryAssignment", DeliveryAssignment_partnerId_active_idx, "DeliveryLocation", DeliveryLocation_assignmentId_recordedAt_idx, "DeliveryAttempt", DeliveryAttempt_assignmentId_createdAt_idx, DeliveryAttempt_orderId_attemptNumber_key

### Community 52 - "Database Migrations & Schema"
Cohesion: 0.32
Nodes (6): "DeliveryPartner", DeliveryPartner_phone_key, "DeliveryPartnerNotification", DeliveryPartnerNotification_partnerId_readAt_createdAt_idx, "DeliveryPartnerSupportTicket", DeliveryPartnerSupportTicket_partnerId_status_createdAt_idx

### Community 54 - "Backend API Services"
Cohesion: 0.38
Nodes (4): MessageResult, VerificationPurpose, nodemailer, @prisma/client

### Community 55 - "Package Allowscripts Module"
Cohesion: 0.29
Nodes (7): allowScripts, bcrypt@6.0.0, esbuild@0.25.12, prisma@6.19.3, @prisma/client@6.19.3, @prisma/engines@6.19.3, vue-demi@0.14.10

### Community 56 - "Package Overrides Module"
Cohesion: 0.29
Nodes (7): overrides, js-yaml, multer, @nestjs/common, @nestjs/core, @nestjs/platform-express, qs

### Community 57 - "Customer Mobile App"
Cohesion: 0.40
Nodes (5): escapeXml(), fs, path, { withAndroidManifest, withDangerousMod }, withApiNetworkSecurity()

### Community 58 - "Customer Mobile App"
Cohesion: 0.33
Nodes (5): compilerOptions, noEmit, strict, extends, expo/tsconfig.base

### Community 59 - "Delivery Mobile App"
Cohesion: 0.40
Nodes (5): escapeXml(), fs, path, { withAndroidManifest, withDangerousMod }, withApiNetworkSecurity()

### Community 60 - "Delivery Mobile App"
Cohesion: 0.33
Nodes (5): compilerOptions, noEmit, strict, extends, expo/tsconfig.base

### Community 61 - "Packages Shared Types Module"
Cohesion: 0.33
Nodes (5): main, name, private, type, version

### Community 62 - "Database Migrations & Schema"
Cohesion: 0.40
Nodes (5): "Pharmacy", Pharmacy_area_active_idx, "PharmacyAssignment", PharmacyAssignment_orderId_active_idx, PharmacyAssignment_pharmacyId_active_idx

### Community 63 - "Customer Mobile App"
Cohesion: 0.40
Nodes (4): config, { getDefaultConfig }, path, workspaceRoot

### Community 64 - "Customer Mobile App"
Cohesion: 0.40
Nodes (3): fs, path, { withDangerousMod }

### Community 65 - "Delivery Mobile App"
Cohesion: 0.50
Nodes (3): api(), ApiError, returnDamagedPackage()

### Community 66 - "Package Dependencies Module"
Cohesion: 0.40
Nodes (5): dependencies, js-yaml, @nestjs/common, @nestjs/core, @nestjs/platform-express

### Community 67 - "Admin Dashboard Views"
Cohesion: 0.83
Nodes (4): markAllPharmacyNotificationsRead(), markPharmacyNotificationRead(), getPharmacyReadNotificationIds(), pharmacyReadNotificationsKey()

### Community 68 - "Database Migrations & Schema"
Cohesion: 0.50
Nodes (4): "Conversation", Conversation_waId_key, "WhatsAppMessage", WhatsAppMessage_providerId_key

### Community 69 - "Database Migrations & Schema"
Cohesion: 0.83
Nodes (3): "Medicine", Medicine_name_active_idx, Medicine_name_strength_dosageForm_key

### Community 70 - "Database Migrations & Schema"
Cohesion: 0.83
Nodes (3): "PhoneVerification", PhoneVerification_phone_purpose_expiresAt_idx, PhoneVerification_tokenHash_key

### Community 71 - "Database Migrations & Schema"
Cohesion: 0.83
Nodes (3): "DeliveryVerification", DeliveryVerification_expiresAt_idx, DeliveryVerification_orderId_key

### Community 73 - "Backend API Services"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 74 - "Customer Web Portal"
Cohesion: 0.50
Nodes (3): *.jpg, *.png, *.svg

### Community 75 - "Delivery Mobile App"
Cohesion: 0.50
Nodes (4): devDependencies, dotenv, @types/react, typescript

### Community 76 - "Delivery Mobile App"
Cohesion: 0.50
Nodes (4): scripts, android, start, typecheck

### Community 77 - "Delivery Mobile App"
Cohesion: 0.50
Nodes (3): LOCATION_TASK, expo-location, expo-task-manager

## Knowledge Gaps
- **513 isolated node(s):** `name`, `version`, `private`, `type`, `dev` (+508 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 632 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppController` connect `API Endpoints & Routing` to `Backend API Services`, `Backend API Services`, `API DTOs & Validation`, `API Endpoints & Routing`, `Backend API Services`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Why does `dependencies` connect `API Dependencies & Setup` to `API Dependencies & Setup`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Why does `Roles()` connect `API Endpoints & Routing` to `API DTOs & Validation`, `Backend API Services`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **What connects `name`, `version`, `private` to the rest of the system?**
  _513 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `API Endpoints & Routing` be split into smaller, more focused modules?**
  _Cohesion score 0.07996523250760539 - nodes in this community are weakly interconnected._
- **Should `Customer Web UI Icons` be split into smaller, more focused modules?**
  _Cohesion score 0.05448774466584377 - nodes in this community are weakly interconnected._
- **Should `Pharmacy Portal Operations` be split into smaller, more focused modules?**
  _Cohesion score 0.05201266395296246 - nodes in this community are weakly interconnected._