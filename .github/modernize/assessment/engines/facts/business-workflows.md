# Core Business Workflows

MediGo connects customers requesting medicines with participating pharmacies and delivery partners. Administrators oversee onboarding and exceptions, while the API coordinates order review, estimates, fulfillment, delivery, and customer-facing status updates.

## Domain Entities

| Entity | Service / Bounded Context | Description | Key Relationships |
|---|---|---|---|
| User | Identity and Access | Login identity and role for customers, pharmacy staff, delivery partners, and administrators. | May link to a customer, pharmacy, delivery partner, or registration application. |
| RegistrationApplication | Partner Onboarding | Application submitted for pharmacy or delivery-partner access, reviewed by an administrator. | Belongs to a user; approval creates an active partner profile. |
| Customer | Customer Management | Person placing medicine requests and receiving order updates. | Owns addresses, orders, and customer notifications. |
| Address | Customer Management | Customer delivery location used for order fulfillment and delivery-area matching. | Belongs to a customer and may be referenced by orders. |
| Pharmacy | Pharmacy Operations | Participating pharmacy that reviews requests, prepares estimates, and fulfills approved orders. | Receives pharmacy assignments and has pharmacy users. |
| Medicine | Catalog | Medicine available for selection in customer ordering and managed by administrators. | Referenced by catalog-based order submissions; order items preserve a description and quantity. |
| Order | Order Management | Customer request and the central record of its lifecycle, fulfillment, payment state, and delivery. | Belongs to a customer; may include an address, items, prescription files, assignments, estimates, status history, and delivery records. |
| PharmacyAssignment | Pharmacy Operations | Routing of an order to a pharmacy for review and fulfillment. | Connects one order with a pharmacy; active assignments control pharmacy visibility. |
| Estimate and EstimateItem | Pricing and Customer Decision | Versioned pharmacy quote with itemized prices and an expiry time. | Belongs to an order; the customer decision identifies the estimate reviewed. |
| CustomerDecision | Pricing and Customer Decision | Customer approval or cancellation of the current estimate. | Connects an order and the estimate on which the decision was made. |
| DeliveryPartner | Delivery Operations | Approved delivery worker who can become available for dispatch. | Receives delivery assignments, notifications, support tickets, earnings, and payouts. |
| DeliveryAssignment | Delivery Operations | Active delivery offer or accepted/picked-up delivery work for an order. | Connects a delivery partner and order; records offer and fulfillment state. |
| DeliveryAttempt | Delivery Operations | Auditable outcome of a delivery attempt, including failure or package return. | Belongs to an order and the relevant assignment. |
| DeliveryVerification | Delivery Operations | Time-limited customer code verification required to complete delivery. | One verification record is associated with an order. |
| CustomerNotification, DeliveryPartnerNotification, AdminNotification | Notifications | In-app updates scoped to the relevant customer, partner, or administrator. | May link to an order, application, or other business record. |
| AuditLog and OrderStatusHistory | Operations and Audit | Traceable record of administrative actions and order lifecycle changes. | References the actor and affected business resource. |
| DeliveryEarning and DeliveryPayout | Delivery Earnings | Auditable delivery credit and manually confirmed settlement records. | Earnings belong to a partner and completed order; payouts aggregate settlement activity. |
| Conversation, WhatsAppMessage, WebhookEvent | Messaging Integration | Records customer conversations/messages and deduplicated inbound webhook events. | Conversation belongs to a customer; webhook event records provider event identity and payload hash. |

## Service-to-Domain Mapping

MediGo is implemented as a modular monolith: one NestJS API and one PostgreSQL/Prisma data store serve the separate web and mobile clients. The following rows are logical bounded contexts, not independently deployed microservices.

| Service | Domain Context | Owned Entities | External Dependencies |
|---|---|---|---|
| NestJS API (`apps/api`) | Identity and partner onboarding | User, RegistrationApplication, EmailVerification | SMTP for email verification and approval/rejection messages; private file storage for uploaded onboarding documents. |
| NestJS API (`apps/api`) | Customer and catalog | Customer, Address, Medicine, CustomerNotification, CustomerSupportMessage | PostgreSQL; prescription file storage. |
| NestJS API (`apps/api`) | Order and pharmacy operations | Order, OrderItem, PrescriptionFile, Pharmacy, PharmacyAssignment, Estimate, EstimateItem, CustomerDecision, OrderStatusHistory | PostgreSQL; email/notification integrations where configured. |
| NestJS API (`apps/api`) | Delivery operations | DeliveryPartner, DeliveryAssignment, DeliveryAttempt, DeliveryVerification, DeliveryLocation, DeliveryPartnerNotification, DeliveryPartnerSupportTicket, DeliveryEarning, DeliveryPayout, DeliveryEarningsDispute | PostgreSQL; push-notification provider when configured; maps/GPS capabilities in clients. |
| NestJS API (`apps/api`) | Messaging and operations | Conversation, WhatsAppMessage, WebhookEvent, Notification, AdminNotification, AuditLog | Meta webhook signature/verification contract; optional Redis/BullMQ for background-job adapter. |
| Admin web (`apps/admin-web`) | Operations console | No independent source of truth; administers shared order, pharmacy, delivery, onboarding, and audit data through the API. | NestJS API. |
| Customer web and mobile (`apps/customer-web`, `apps/mobile/customer`) | Customer experience | No independent source of truth; submits orders and reads customer-scoped order, notification, and tracking data through the API. | NestJS API; device capabilities in the mobile client. |
| Pharmacy web (`apps/pharmacy-web`) | Pharmacy fulfillment | No independent source of truth; reads assigned work, submits estimates, and updates fulfillment through the API. | NestJS API. |
| Delivery web and mobile (`apps/delivery-web`, `apps/mobile/delivery`) | Delivery partner experience | No independent source of truth; reads assigned work, accepts/rejects offers, records handover/status/location, and accesses notifications through the API. | NestJS API; mobile location and optional push services. |

The API is the source of truth for authorization, order state, assignment, pricing decisions, registration decisions, notifications, and audit history. Clients share these records through role-scoped REST APIs; they do not communicate directly with each other. The database is shared across the bounded contexts, with IDs linking records such as order-to-customer, order-to-pharmacy assignment, and order-to-delivery assignment.

## Primary Workflows

### Workflow 1: Customer order through pharmacy review and delivery

1. The customer signs in and submits a medicine request, optionally attaching a prescription. The API checks that the selected pharmacy and medicines are active, validates the request and allowed prescription file types/content, and creates the customer order, order items, pharmacy assignment, initial status history, customer notification, and admin notification in a database transaction.
2. The order begins in `ASSIGNED`, visible to its assigned pharmacy and administrators. A pharmacy reviews the request and submits an itemized estimate. The API calculates line totals and overall total, versions the estimate, sets a 24-hour expiry, and moves the order to `ESTIMATED`.
3. The customer approves or declines the current estimate. The API requires the order to be `ESTIMATED`, the supplied estimate ID to match the latest version, and the estimate not to have expired. Approval moves to `APPROVED`; decline is represented as `CANCELLED`.
4. For an approved order, customer checkout records the selected payment method/status and moves the order to `PREPARING`. This is not an external payment-provider settlement workflow; online checkout records a payment reference/status in the current MVP.
5. The pharmacy prepares the order and changes it to `READY`. This triggers delivery dispatch. The customer receives in-app notifications for configured order status changes.
6. On successful delivery, the partner records acceptance, pharmacy arrival, package-integrity confirmation, and pickup; pickup moves the order to `IN_DELIVERY`. The customer provides the short-lived delivery code; the API verifies it before moving to `DELIVERED` and recording the delivery attempt. If earnings are configured, the API creates a pending-manual-settlement credit.

### Workflow 2: Delivery dispatch and delivery attempt

1. When an order becomes `READY`, the API asks the delivery-dispatch service to offer it; a background scan also checks ready, unassigned orders and expired offers every five seconds.
2. Dispatch selects an active, available partner whose area matches the order address, whose account is active, and who has no conflicting active delivery. It creates an active `ASSIGNED` offer, persists a partner notification, and attempts a push notification. If no offer is active, a `READY` order is listed under Available Deliveries for eligible partner accounts.
3. The offered partner has 30 seconds to accept. Accepting changes the assignment state to `ACCEPTED`; rejecting deactivates the offer and immediately triggers another dispatch attempt. An unanswered offer expires and the scanner tries the next eligible partner. A partner can also claim an unassigned ready order; the API serializes the claim, verifies the order is still unassigned and the partner is active, online, and not already handling a delivery, then creates an accepted assignment. With no eligible partner or no usable address area, the order remains ready and visible in Available Deliveries until a partner claims it or a later dispatch offer is made.
4. The partner records arrival, confirms package integrity at handover, and records temperature only when the order requires temperature control. Successful pickup changes the order to `IN_DELIVERY`.
5. Delivery completion requires an unexpired six-digit customer code, stored as a salted hash with an encrypted code, and is limited to five failed attempts. A failed delivery is recorded with a reason and attempt history. For damaged/missing packages, the partner must return the package and the pharmacy must clear it before an administrator can redispatch it.
6. Administrators can manually reassign eligible orders. The API serializes assignment changes and records notifications for the new partner and any previous partner removed from the assignment.

### Workflow 3: Delivery-partner onboarding and review

1. An applicant requests email verification, verifies the emailed OTP, and creates a delivery account. The account is inactive and the application remains pending.
2. The applicant signs in to setup mode, completes personal/address/vehicle and identity details, uploads identity, PAN, and driving-licence documents, and submits the application. The API validates required values, encrypts sensitive references, records submission, and notifies administrators.
3. An administrator reviews the application and verifies the uploaded identity/PAN/driving-licence documents, including driving-licence verification where required.
4. Approval is allowed only for a complete application with verified documents. In one transaction, the API creates the delivery-partner profile, activates the user, records the review, and creates an in-app approval notification; an approval email is then attempted. Rejection records the review and sends a rejection email. Applicants can observe their reviewed status through setup-mode profile access.

### Workflow 4: WhatsApp webhook intake (current MVP boundary)

1. The API supports the Meta webhook verification handshake and, outside mock mode, checks the request signature.
2. It hashes and upserts a webhook event using the provider event ID (or a deterministic fallback), then submits the event to the configured job adapter.
3. The current job processor logs the received event; it does not parse messages or create customer orders. The README and implementation notes explicitly identify full WhatsApp message/media processing and order creation as future work.

### Other Workflows

- Customer and delivery-partner support requests are stored by the API; administrators can respond or resolve them, producing partner notifications where applicable.
- Delivery earnings disputes and payout records are managed as administrative operations. A completed order only creates an earning credit when the per-order earning configuration is set; settlement is not marked complete without a confirmed settlement record.
- Administrators maintain medicines and partner profiles, inspect order queues and reports, and use audit records to review operational actions.

## Cross-Service Data Flows

- **Client to API:** Each portal/mobile client sends authenticated REST requests to the same NestJS API. JWT role and linked customer/pharmacy/partner IDs determine which orders and records the API returns. Customer reads are scoped to the customer; pharmacy reads require an active pharmacy assignment; delivery reads require an active delivery assignment.
- **Customer to pharmacy:** The customer order request identifies an active pharmacy, and the API creates the order and pharmacy assignment together. The pharmacy reads that assignment, submits a versioned estimate, and updates the same order lifecycle. The customer decision references the current estimate.
- **Pharmacy to delivery:** Pharmacy status changes to `READY` trigger dispatch. Dispatch joins the order’s delivery address with active partner profiles and existing assignments to choose a partner; it persists the assignment and partner notification before attempting push delivery. If no active assignment exists, the API also returns the ready order in the Available Deliveries list. Claiming it creates the active assignment under an order lock; subsequent delivery-list reads show it only to the accepting partner.
- **Order status to customer:** Order-state changes, status history, audit records, and applicable customer notifications are written within the same transaction. Customer clients read these persisted records; a public tracking route exposes a limited status/history view only when the tracking token is valid, unrevoked, and unexpired.
- **Delivery completion to earnings:** Verified delivery completion writes the terminal order transition and delivery attempt; an earning credit is created in that transaction only if configured. Payout settlement remains a separate administrative record.
- **Onboarding to active delivery:** Registration application data and identity references are reviewed before approval creates the delivery-partner profile and links it to the user. Delivery dispatch only considers active partner profiles and active user accounts.
- **WhatsApp boundary:** Webhook events are deduplicated and passed to the job adapter, but current background handling only logs them. Incoming WhatsApp data is not transformed into orders and outbound WhatsApp messaging is not a completed workflow in this MVP.
- **Failure/degradation behavior:** Failed email/push delivery is surfaced as a delivery outcome or logged without rolling back the already-committed business decision. Dispatch with no eligible partner leaves a ready order without an active delivery offer; the periodic scan retries when eligibility changes. Background job durability depends on adapter: the in-memory development adapter is not durable or coordinated across processes; BullMQ is the configured production option.

## Business Workflow Sequence

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Customer as "Customer"
    participant Client as "Customer App"
    participant API as "MediGo API"
    participant DB as "PostgreSQL"
    participant Pharmacy as "Pharmacy Staff"
    participant Dispatch as "Delivery Dispatch"
    participant Partner as "Delivery Partner"

    Customer->>Client: Submit medicine request and optional prescription
    Client->>API: Create order for selected active pharmacy
    API->>API: Validate request and prescription
    API->>DB: Save order, items, pharmacy assignment, history, notifications
    DB-->>API: Order created in ASSIGNED
    API-->>Client: Return order confirmation
    Pharmacy->>API: Review request and submit itemized estimate
    API->>DB: Save versioned estimate and move order to ESTIMATED
    DB-->>API: Estimate saved
    API-->>Client: Notify customer estimate is ready
    Customer->>Client: Approve or decline current estimate
    Client->>API: Submit decision with estimate ID
    API->>API: Check current estimate and expiry
    alt Customer approves
        API->>DB: Record approval and move order to APPROVED
        Customer->>Client: Complete checkout
        Client->>API: Submit payment method and checkout
        API->>DB: Record payment status and move order to PREPARING
        Pharmacy->>API: Prepare order and mark READY
        API->>DB: Save READY status
        API-)Dispatch: Request partner offer
        loop While ready order has eligible partners
            Dispatch->>DB: Select available partner and create offer
            Dispatch-)Partner: Send offer notification
            alt Partner accepts within 30 seconds
                Partner->>API: Accept offer
                API->>DB: Mark assignment ACCEPTED
                Partner->>API: Confirm arrival and package handover
                API->>DB: Record pickup and move order to IN_DELIVERY
                API-->>Client: Notify customer order is out for delivery
                Customer->>Partner: Provide delivery verification code
                Partner->>API: Submit delivery completion and code
                API->>DB: Verify code and record DELIVERED attempt
                API-->>Client: Notify customer delivery is complete
            else Partner rejects or offer expires
                Dispatch->>DB: Deactivate offer and try another eligible partner
            end
        end
    else Customer declines or estimate is expired
        API->>DB: Reject stale decision or move order to CANCELLED
        API-->>Client: Return decision result or expiry error
    end
```

## Business Rules & Decision Logic

### Validation and eligibility

- **Customer order validation:** Require an authenticated customer, an active selected pharmacy, active catalog medicines, and at least one medicine or prescription. Uploaded prescriptions must be non-empty PDF/JPG/PNG files whose content matches the declared type; the file size limit is 5 MB.
- **Estimate validation:** An estimate requires at least one item and is only accepted while the order is `ASSIGNED` or `REVIEWING`. The customer decision must reference the latest estimate while the order is `ESTIMATED` and the estimate has not expired (24-hour expiry).
- **Delivery-partner registration:** Email verification is required before registration; setup requires complete address, minimum-age confirmation, supported vehicle type, identity/PAN/driving-licence documents and valid references. Approval requires document review and verification.
- **Dispatch eligibility:** Partner profile and user must be active; partner must be available, match the order delivery area without case sensitivity, have no conflicting active delivery, and not already have an assignment for the same order.
- **Delivery verification:** Completion requires an existing, unexpired, unused verification code and fewer than five prior failed attempts. The submitted code is hash-compared in constant time.
- **Package handling:** Temperature is recorded only for orders marked temperature-controlled. Package integrity must be confirmed before pickup. A damaged/missing package requires documented return and pharmacy clearance before redispatch.
- **Access control:** Role checks and resource ownership/assignment checks are enforced in the API. Client-side hiding is not an authorization rule.

### State transitions and decisions

- **Order lifecycle:** `NEW → NEEDS_DETAILS` or `ASSIGNED → REVIEWING → ESTIMATED → APPROVED → PREPARING → READY → IN_DELIVERY → DELIVERED`. `CANCELLED` is permitted only from eligible pre-delivery states. `UNAVAILABLE` can be set during pharmacy review. `FAILED_DELIVERY` can return to `READY` after permitted redispatch checks. `DELIVERED`, `CANCELLED`, and `UNAVAILABLE` are terminal.
- **Estimate decision:** Approval proceeds to checkout and preparation; declining the current estimate maps to `CANCELLED`. Stale or expired estimate decisions are rejected.
- **Delivery offer:** An offer is active for up to 30 seconds. Acceptance moves its assignment to `ACCEPTED`; rejection or timeout deactivates/expires it and dispatch tries another eligible partner. Assignment is distinct from pickup.
- **Delivery completion:** Pharmacy handover moves order to `IN_DELIVERY`; only verified code completion moves it to `DELIVERED`. A failed attempt is recorded with a reason and can require extra return/clearance steps before another dispatch.
- **Payment and earning:** Checkout stores `PAID` for the online selection or `COD_PENDING` for cash-on-delivery; this MVP does not integrate an online payment processor. Delivery earnings are optional configuration-driven ledger credits and remain pending manual settlement.
- **Partner review:** Approval creates/activates the partner profile and user relationship; rejection leaves the application rejected and does not activate the account.

### Transactions, errors, and audit

- **Transactions:** Customer order creation persists the order, items, assignment, history, notifications, and audit record in a database transaction. Status transitions use a conditional update against the previously read status to reject concurrent stale changes; associated history, audit, and customer notifications are written in the transition flow. Registration approval and delivery assignment changes also use transactions; order/partner rows are locked for dispatch and serialized assignment changes.
- **Error handling:** Invalid state transitions, stale estimates, unauthorized resource access, unavailable records, and invalid delivery verification produce explicit API errors. If prescription storage succeeds but order creation fails, the uploaded file is removed. Notification transport failure does not reverse an already-recorded approval.
- **Auditability:** Administrative and fulfillment actions write audit records; order transitions and delivery attempts retain separate business history.
- **Authorization:** The API scopes order visibility by customer ownership, active pharmacy assignment, or active delivery assignment. Admin routes manage cross-account operations; public tracking is limited and token-gated.

> Note: WhatsApp order creation and full outbound messaging are not implemented in the current MVP. The documented WhatsApp workflow stops after verified/deduplicated webhook receipt and background logging.
