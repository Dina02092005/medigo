# Graph Report - medigo  (2026-11-04)

## Corpus Check
- 144 files · ~939,702 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 14 file(s) not represented in the graph (top: .css 6, (none) 2, .Dockerfile 2)

## Summary
- 1668 nodes · 3380 edges · 123 communities (84 shown, 18 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 65 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `71de2539`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- AppController
- CustomerPortal.tsx
- pharmacy-web/src/pages/DashboardApp.tsx
- app.controller.ts
- DeliveryPortal
- customer/src/App.tsx
- customer-web/src/components/Icons.tsx
- customer/package.json
- 20261020000000_init/migration.sql
- api/package.json
- admin-web/package.json
- DashboardApp
- customer-web/package.json
- delivery-web/package.json
- App
- delivery/src/App.tsx
- pharmacy-web/package.json
- admin-web/src/pages/DashboardApp.tsx
- scripts
- NetworkDirectory
- 20261023180000_delivery_safeguards_and_payouts/migration.sql
- compilerOptions
- dependencies
- CustomerPortal
- compilerOptions
- compilerOptions
- compilerOptions
- compilerOptions
- admin-web/src/pages/AdminOperations.tsx
- PrismaService
- delivery/package.json
- Pharmacies.tsx
- Address
- PushNotificationService
- JobsService
- OutboundOtpService
- DeliveryApp
- "RegistrationApplication"
- expo
- dependencies
- shared-types/src/index.ts
- PartnerMessagingService
- expo
- ensure-db.mjs
- DashboardApp
- patch_customer_web.js
- DeliveryDispatchService
- MediGo Platform
- package.json
- AdminSignInPage
- "Customer"
- "DeliveryAssignment"
- "DeliveryPartner"
- app.module.ts
- "AdminNotification"
- allowScripts
- overrides
- customer/plugins/withApiNetworkSecurity.js
- customer/tsconfig.json
- delivery/plugins/withApiNetworkSecurity.js
- delivery/tsconfig.json
- shared-types/package.json
- pharmacy-web/src/pages/AdminOperations.tsx
- metro.config.js
- withGradleWrapperTimeout.js
- api.ts
- dependencies
- load
- "Conversation"
- load
- 20261022210000_phone_verification_tokens/migration.sql
- "DeliveryVerification"
- partner-messaging.service.ts
- tsconfig.build.json
- vite-env.d.ts
- devDependencies
- scripts
- formatOrderStatus
- dev-all.mjs
- dev-portals.mjs
- admin-web/src/env.d.ts
- nest-cli.json
- delivery/app.config.js
- pharmacy-web/src/env.d.ts
- Prisma Migration Enforcement Rule
- Email OTP Verification and Notification
- "EmailVerification"
- types/index.ts
- Core Business Workflows
- rules/graphify.md
- workflows/graphify.md
- getPharmacyReadNotificationIds
- Orders.tsx
- PrescriptionManagement
- main.ts
- Dashboard.tsx
- Profile.tsx
- ErrorBoundary
- 20261031120001_updated_business_workflow/migration.sql
- AuthScreen
- PharmacyEstimateForm
- delivery-web/src/env.d.ts

## God Nodes (most connected - your core abstractions)
1. `AppController` - 140 edges
2. `Roles()` - 111 edges
3. `principal` - 79 edges
4. `DeliveryPortal()` - 40 edges
5. `App()` - 32 edges
6. `CustomerPortal()` - 29 edges
7. `DashboardApp()` - 26 edges
8. `Address` - 24 edges
9. `NavItem` - 24 edges
10. `DeliveryApp()` - 24 edges

## Surprising Connections (you probably didn't know these)
- `JWT Authentication and Role Guards` --implements--> `MediGo Platform`  [INFERRED]
  docs/IMPLEMENTATION.md → README.md
- `6-Digit Customer Delivery Completion Code` --conceptually_related_to--> `Delivery Partner Workflow`  [INFERRED]
  docs/IMPLEMENTATION.md → README.md
- `Delivery Partner Earnings Ledger` --conceptually_related_to--> `Delivery Partner Workflow`  [INFERRED]
  docs/IMPLEMENTATION.md → README.md
- `Prisma Migration Enforcement Rule` --rationale_for--> `PostgreSQL Container Setup`  [INFERRED]
  AGENTS.md → docker-compose.yml
- `Order_assignedDeliveryPartnerId_idx` --indexes--> `"Order"`  [EXTRACTED]
  apps/api/prisma/migrations/20261031120001_updated_business_workflow/migration.sql → apps/api/prisma/migrations/20261020000000_init/migration.sql

## Import Cycles
- None detected.

## Communities (123 total, 18 thin omitted)

### Community 0 - "AppController"
Cohesion: 0.06
Nodes (25): AppController, hasCompleteDeliveryRegistration(), normalizePartnerPhone(), profileImageMime(), registrationDocumentMime(), validDrivingLicenseNumber(), validIdentityDocumentNumber(), principal (+17 more)

### Community 1 - "CustomerPortal.tsx"
Cohesion: 0.16
Nodes (21): Bell(), CheckCircle2(), ChevronRight(), ClipboardList(), MessageCircle(), CATEGORIES, getNavFromPath(), getPathForNav() (+13 more)

### Community 2 - "pharmacy-web/src/pages/DashboardApp.tsx"
Cohesion: 0.11
Nodes (18): AdminNotification, adminPages, Choice, MedicineSearchResult, Order, OrderFilters, PharmacyDashboard(), setPreset() (+10 more)

### Community 3 - "app.controller.ts"
Cohesion: 0.11
Nodes (69): adminActionableNotificationTypes, AdminPricingDto, AssignDto, CheckoutOrderDto, CompleteDeliveryRegistrationDto, CreateAddressDto, CreateCustomerOrderDto, CreateDeliveryPartnerDto (+61 more)

### Community 4 - "DeliveryPortal"
Cohesion: 0.05
Nodes (49): dateTime(), DeliveryNotification, DeliveryPortal(), completeHandoverPickup(), completeRegistration(), confirmAssignmentStage(), decideAssignment(), load() (+41 more)

### Community 5 - "customer/src/App.tsx"
Cohesion: 0.04
Nodes (72): Address, apiBase, AVATAR_PRESETS, CATEGORIES, CustomerNotification, DEFAULT_ADDRESSES, DeliveryAssignment, DeliveryLocation (+64 more)

### Community 6 - "customer-web/src/components/Icons.tsx"
Cohesion: 0.10
Nodes (21): AlertTriangle(), Camera(), Eye(), EyeOff(), FileText(), FileUp(), GoogleIcon(), IconProps (+13 more)

### Community 7 - "customer/package.json"
Cohesion: 0.06
Nodes (30): dependencies, expo, expo-build-properties, expo-constants, expo-document-picker, expo-secure-store, react, react-native (+22 more)

### Community 8 - "20261020000000_init/migration.sql"
Cohesion: 0.10
Nodes (37): "Address", Address_customerId_idx, "AuditLog", AuditLog_resourceType_resourceId_createdAt_idx, "CustomerDecision", CustomerDecision_orderId_estimateId_key, "Estimate", Estimate_orderId_version_key (+29 more)

### Community 9 - "api/package.json"
Cohesion: 0.08
Nodes (25): dotenv, @nestjs/common, @nestjs/core, @nestjs/platform-express, typescript, name, private, version (+17 more)

### Community 10 - "admin-web/package.json"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 11 - "DashboardApp"
Cohesion: 0.12
Nodes (22): clearStoredAuth(), DashboardApp(), downloadPrescription(), login(), markAllPharmacyNotificationsRead(), markPharmacyNotificationRead(), navigateToPage(), openNotification() (+14 more)

### Community 12 - "customer-web/package.json"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 13 - "delivery-web/package.json"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 14 - "App"
Cohesion: 0.09
Nodes (22): api(), App(), applyUserAvatar(), decideEstimate(), handleCancelRequest(), handleConfirmCheckout(), handleDeleteAddress(), handleLoginSuccess() (+14 more)

### Community 15 - "delivery/src/App.tsx"
Cohesion: 0.07
Nodes (27): App(), C, dateTime(), DeliveryNotification, DisputeRecord, EarningsRecord, EarningsStatus, Filter (+19 more)

### Community 16 - "pharmacy-web/package.json"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 17 - "admin-web/src/pages/DashboardApp.tsx"
Cohesion: 0.11
Nodes (24): adminBreadcrumbParents, adminInternalPages, AdminNotification, AdminOverview(), adminPages, Choice, mutate(), openOrder() (+16 more)

### Community 18 - "scripts"
Cohesion: 0.09
Nodes (23): scripts, android:customer, android:delivery, build, db:generate, db:migrate, db:seed, db:setup (+15 more)

### Community 19 - "NetworkDirectory"
Cohesion: 0.28
Nodes (13): NetworkDirectory(), checkDeliveryPhone(), contactEmailValue(), continueForm(), emailIsVerified(), load(), openEditor(), reportDirectoryError() (+5 more)

### Community 20 - "20261023180000_delivery_safeguards_and_payouts/migration.sql"
Cohesion: 0.18
Nodes (18): "DeliveryEarning", DeliveryEarning_orderId_key, DeliveryEarning_partnerId_createdAt_idx, DeliveryEarning_partnerId_status_idx, DeliveryEarning_payoutId_idx, "DeliveryEarningsDispute", DeliveryEarningsDispute_earningId_idx, DeliveryEarningsDispute_partnerId_status_createdAt_idx (+10 more)

### Community 21 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowSyntheticDefaultImports, declaration, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, incremental, module (+10 more)

### Community 22 - "dependencies"
Cohesion: 0.04
Nodes (47): dependencies, bcrypt, bullmq, class-transformer, class-validator, dotenv, es-toolkit, helmet (+39 more)

### Community 23 - "CustomerPortal"
Cohesion: 0.11
Nodes (14): CustomerPortal(), decideEstimate(), handleCancelRequest(), handleConfirmCheckout(), handleDeleteAddress(), handleSaveProfile(), handleSetDefaultAddress(), loadData() (+6 more)

### Community 24 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 26 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 27 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 28 - "admin-web/src/pages/AdminOperations.tsx"
Cohesion: 0.08
Nodes (17): AddMedicinePage(), AdminNotification, AdminOperations(), AuditEvent, Customer, CustomerDirectory(), CustomerSupportQuery, DeliveryEarningsDispute (+9 more)

### Community 29 - "PrismaService"
Cohesion: 0.14
Nodes (6): JwtGuard, RolesGuard, Injectable, PrismaService, Injectable, @nestjs/jwt

### Community 30 - "delivery/package.json"
Cohesion: 0.10
Nodes (19): dotenv, expo, expo-build-properties, expo-constants, expo-secure-store, react, react-native, @types/react (+11 more)

### Community 31 - "Pharmacies.tsx"
Cohesion: 0.16
Nodes (17): ArrowRight(), Building2(), Clock(), MapPin(), Pill(), ShieldCheck(), Truck(), DeliveryBanner() (+9 more)

### Community 32 - "Address"
Cohesion: 0.21
Nodes (20): Check(), ShoppingBag(), PharmacyCardProps, RequestReviewProps, Cart(), CartProps, CheckoutProps, DashboardProps (+12 more)

### Community 33 - "PushNotificationService"
Cohesion: 0.20
Nodes (5): PushDeliveryResult, PushMessage, PushNotificationProvider, PushNotificationService, Injectable

### Community 34 - "JobsService"
Cohesion: 0.21
Nodes (6): BullMq, BullQueue, BullWorker, JobsService, Injectable, WebhookJob

### Community 35 - "OutboundOtpService"
Cohesion: 0.21
Nodes (5): OtpDeliveryResult, OutboundOtpService, SmsOtpProvider, Injectable, WhatsAppOtpProvider

### Community 36 - "DeliveryApp"
Cohesion: 0.14
Nodes (13): api(), DeliveryApp(), chooseRegistrationDocument(), completeRegistration(), markDeliveryNotificationRead(), removeProfilePhoto(), returnDamagedPackage(), saveProfilePhoto() (+5 more)

### Community 37 - ""RegistrationApplication""
Cohesion: 0.83
Nodes (3): "RegistrationApplication", RegistrationApplication_status_createdAt_idx, RegistrationApplication_userId_key

### Community 38 - "expo"
Cohesion: 0.17
Nodes (11): package, permissions, softwareKeyboardLayoutMode, expo, android, name, orientation, plugins (+3 more)

### Community 39 - "dependencies"
Cohesion: 0.17
Nodes (12): dependencies, expo, expo-build-properties, expo-constants, expo-image-picker, expo-location, expo-secure-store, expo-task-manager (+4 more)

### Community 40 - "shared-types/src/index.ts"
Cohesion: 0.11
Nodes (16): AdminPricingPayload, DISPUTE_REASONS, DISPUTE_STATUSES, DisputeReason, DisputeStatus, ORDER_STATUSES, OrderStatus, PaymentVerificationPayload (+8 more)

### Community 42 - "expo"
Cohesion: 0.20
Nodes (9): package, expo, android, name, orientation, plugins, scheme, slug (+1 more)

### Community 43 - "ensure-db.mjs"
Cohesion: 0.33
Nodes (9): __dirname, __filename, getDatabaseConfig(), isPortOpen(), main(), probePort(), rootDir, startLocalPostgres() (+1 more)

### Community 44 - "DashboardApp"
Cohesion: 0.20
Nodes (11): DashboardApp(), markAllNotificationsRead(), navigateToPage(), openNotification(), registerPharmacy(), sendResetLink(), signOut(), pageFromLocation() (+3 more)

### Community 45 - "patch_customer_web.js"
Cohesion: 0.09
Nodes (22): fs, isCrlf, isReqCrlf, newBtnLines, newBtnStr, newConfirmLines, newConfirmStr, newDecideLines (+14 more)

### Community 46 - "DeliveryDispatchService"
Cohesion: 0.27
Nodes (3): DeliveryDispatchService, OFFERABLE_ORDER_STATUSES, Injectable

### Community 47 - "MediGo Platform"
Cohesion: 0.14
Nodes (13): AES-256-GCM PII Data Encryption, 6-Digit Customer Delivery Completion Code, Delivery Partner Earnings Ledger, JWT Authentication and Role Guards, Architecture migration status, Execution environments, Existing functionality and destination, Remaining migration work (+5 more)

### Community 48 - "package.json"
Cohesion: 0.22
Nodes (8): @nestjs/common, @nestjs/core, @nestjs/platform-express, name, private, version, workspaces, js-yaml

### Community 49 - "AdminSignInPage"
Cohesion: 0.29
Nodes (4): AdminSignInPage(), requestResetCode(), sendResetCode(), AdminSignInPageProps

### Community 50 - ""Customer""
Cohesion: 0.24
Nodes (10): "Customer", Customer_phone_key, "Medicine", Medicine_name_active_idx, Medicine_name_strength_dosageForm_key, "CustomerNotification", CustomerNotification_customerId_readAt_createdAt_idx, "CustomerSupportMessage" (+2 more)

### Community 51 - ""DeliveryAssignment""
Cohesion: 0.32
Nodes (7): "DeliveryAssignment", DeliveryAssignment_partnerId_active_idx, "DeliveryLocation", DeliveryLocation_assignmentId_recordedAt_idx, "DeliveryAttempt", DeliveryAttempt_assignmentId_createdAt_idx, DeliveryAttempt_orderId_attemptNumber_key

### Community 52 - ""DeliveryPartner""
Cohesion: 0.32
Nodes (6): "DeliveryPartner", DeliveryPartner_phone_key, "DeliveryPartnerNotification", DeliveryPartnerNotification_partnerId_readAt_createdAt_idx, "DeliveryPartnerSupportTicket", DeliveryPartnerSupportTicket_partnerId_status_createdAt_idx

### Community 53 - "app.module.ts"
Cohesion: 0.22
Nodes (6): OnboardingDataService, PrescriptionStorageService, Injectable, Optional, @nestjs/config, @nestjs/throttler

### Community 55 - "allowScripts"
Cohesion: 0.29
Nodes (7): allowScripts, bcrypt@6.0.0, esbuild@0.25.12, prisma@6.19.3, @prisma/client@6.19.3, @prisma/engines@6.19.3, vue-demi@0.14.10

### Community 56 - "overrides"
Cohesion: 0.29
Nodes (7): overrides, js-yaml, multer, @nestjs/common, @nestjs/core, @nestjs/platform-express, qs

### Community 57 - "customer/plugins/withApiNetworkSecurity.js"
Cohesion: 0.40
Nodes (5): escapeXml(), fs, path, { withAndroidManifest, withDangerousMod }, withApiNetworkSecurity()

### Community 58 - "customer/tsconfig.json"
Cohesion: 0.33
Nodes (5): compilerOptions, noEmit, strict, extends, expo/tsconfig.base

### Community 59 - "delivery/plugins/withApiNetworkSecurity.js"
Cohesion: 0.40
Nodes (5): escapeXml(), fs, path, { withAndroidManifest, withDangerousMod }, withApiNetworkSecurity()

### Community 60 - "delivery/tsconfig.json"
Cohesion: 0.33
Nodes (5): compilerOptions, noEmit, strict, extends, expo/tsconfig.base

### Community 61 - "shared-types/package.json"
Cohesion: 0.33
Nodes (5): main, name, private, type, version

### Community 62 - "pharmacy-web/src/pages/AdminOperations.tsx"
Cohesion: 0.20
Nodes (9): AdminOperations(), AuditEvent, Customer, DirectoryRecord, Medicine, Metrics, Request, orderStatuses (+1 more)

### Community 63 - "metro.config.js"
Cohesion: 0.40
Nodes (4): config, { getDefaultConfig }, path, workspaceRoot

### Community 64 - "withGradleWrapperTimeout.js"
Cohesion: 0.40
Nodes (3): fs, path, { withDangerousMod }

### Community 66 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, js-yaml, @nestjs/common, @nestjs/core, @nestjs/platform-express

### Community 67 - "load"
Cohesion: 0.14
Nodes (13): AuditLog(), load(), DeliveryDisputes(), update(), MedicineCatalog(), save(), toggleActive(), toggleActive() (+5 more)

### Community 68 - ""Conversation""
Cohesion: 0.50
Nodes (4): "Conversation", Conversation_waId_key, "WhatsAppMessage", WhatsAppMessage_providerId_key

### Community 69 - "load"
Cohesion: 0.22
Nodes (9): AuditLog(), load(), CustomerDirectory(), MedicineCatalog(), save(), toggleActive(), NetworkDirectory(), save() (+1 more)

### Community 70 - "20261022210000_phone_verification_tokens/migration.sql"
Cohesion: 0.83
Nodes (3): "PhoneVerification", PhoneVerification_phone_purpose_expiresAt_idx, PhoneVerification_tokenHash_key

### Community 71 - ""DeliveryVerification""
Cohesion: 0.83
Nodes (3): "DeliveryVerification", DeliveryVerification_expiresAt_idx, DeliveryVerification_orderId_key

### Community 72 - "partner-messaging.service.ts"
Cohesion: 0.24
Nodes (5): db, MessageResult, VerificationPurpose, nodemailer, @prisma/client

### Community 73 - "tsconfig.build.json"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 74 - "vite-env.d.ts"
Cohesion: 0.50
Nodes (3): *.jpg, *.png, *.svg

### Community 75 - "devDependencies"
Cohesion: 0.50
Nodes (4): devDependencies, dotenv, @types/react, typescript

### Community 76 - "scripts"
Cohesion: 0.50
Nodes (4): scripts, android, start, typecheck

### Community 77 - "formatOrderStatus"
Cohesion: 0.24
Nodes (9): Reports(), AdminOverview(), mutate(), openOrder(), OrderDetails(), OrdersPanel(), handleSubmit(), PharmacyWorkspacePage() (+1 more)

### Community 101 - "types/index.ts"
Cohesion: 0.13
Nodes (16): CreditCard(), Package(), Checkout(), Requests(), DeliveryAssignment, DeliveryLocation, DeliveryPartner, Estimate (+8 more)

### Community 102 - "Core Business Workflows"
Cohesion: 0.12
Nodes (15): Business Rules & Decision Logic, Business Workflow Sequence, Core Business Workflows, Cross-Service Data Flows, Domain Entities, Other Workflows, Primary Workflows, Service-to-Domain Mapping (+7 more)

### Community 106 - "getPharmacyReadNotificationIds"
Cohesion: 0.83
Nodes (4): markAllPharmacyNotificationsRead(), markPharmacyNotificationRead(), getPharmacyReadNotificationIds(), pharmacyReadNotificationsKey()

### Community 107 - "Orders.tsx"
Cohesion: 0.18
Nodes (9): ChevronDown(), Heart(), House(), Navigation(), Receipt(), RotateCcw(), Sparkles(), Orders() (+1 more)

### Community 108 - "PrescriptionManagement"
Cohesion: 0.33
Nodes (7): FinancialManagement(), loadData(), settlePharmacy(), pharmacyRetailSubtotal(), PrescriptionManagement(), approvePricing(), assignPharmacy()

### Community 109 - "main.ts"
Cohesion: 0.25
Nodes (5): AppModule, Module, helmet, @nestjs/swagger, reflect-metadata

### Community 110 - "Dashboard.tsx"
Cohesion: 0.25
Nodes (7): Activity(), Bandage(), Thermometer(), Wind(), MedigoAnimatedMascot(), MedigoAnimatedMascotProps, Dashboard()

### Community 111 - "Profile.tsx"
Cohesion: 0.22
Nodes (7): Phone(), Plus(), Trash2(), Addresses(), AddressesProps, Profile(), ProfileProps

### Community 113 - "20261031120001_updated_business_workflow/migration.sql"
Cohesion: 0.50
Nodes (4): Order_assignedDeliveryPartnerId_idx, Order_assignedPharmacyId_idx, "PharmacyNotification", PharmacyNotification_pharmacyId_readAt_createdAt_idx

## Knowledge Gaps
- **596 isolated node(s):** `name`, `version`, `private`, `type`, `dev` (+591 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 758 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppController` connect `AppController` to `OutboundOtpService`, `app.controller.ts`, `app.module.ts`, `PushNotificationService`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Why does `Roles()` connect `AppController` to `app.controller.ts`, `PrismaService`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **Why does `scripts` connect `dependencies` to `api/package.json`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **What connects `name`, `version`, `private` to the rest of the system?**
  _596 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AppController` be split into smaller, more focused modules?**
  _Cohesion score 0.060387002555677256 - nodes in this community are weakly interconnected._
- **Should `pharmacy-web/src/pages/DashboardApp.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10952380952380952 - nodes in this community are weakly interconnected._
- **Should `app.controller.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11227364185110664 - nodes in this community are weakly interconnected._