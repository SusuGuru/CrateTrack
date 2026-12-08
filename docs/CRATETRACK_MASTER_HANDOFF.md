# CrateTrack master handoff

> **Planning baseline, superseded for local development only.** On 2026-12-04 the user explicitly authorized development and local fictional-data testing. Gate 1 remains open and Gate 2 has not started. Production deployment, live data and operational use require separate approval. Read the [implementation status](IMPLEMENTATION_STATUS.md) and [startup instructions](../README.md) for the actual local build and verification record.

## Project and business objective

The authorized local build now extends the site-to-site flow with farmer custody. A scoped Field Supervisor receives an assigned empty-crate shipment, issues to named farmers, accepts partial filled returns and dispatches them back to the shop. Crate identity stays permanent. Filled shop receipts await stock review under the safe local default. See [current implementation](IMPLEMENTATION_STATUS.md) for verification and [resume instructions](RESUME_INSTRUCTIONS.md) for the repeatable walkthrough.

CrateTrack is the proposed crate logistics platform for FarmMate, the confirmed single-company pilot organization. It links a permanent crate identity to dispatch manifests, receipt batches, custody history and discrepancies across locations. It aims to reduce lookup and reconciliation friction and make accountable handovers easier to verify. FarmMate's current process, volumes, losses, staff, costs and expected savings remain unverified. Use the pilot to compare a confirmed baseline with actual operator and inventory outcomes.

## Product and technology

| Layer | Design and reason |
| --- | --- |
| Mobile PWA | Next.js, React, TypeScript and Tailwind CSS provide the web interface. Browser PWA capabilities support installation where available and an offline app shell. ZXing decodes QR codes on a phone. IndexedDB with Dexie stores permitted local scans and context for reliable review after interruption. |
| Desktop management | A responsive administrative experience in the same web application and under the same access model. It provides inventory, shipments, locations, fleet, staff, cases, weight/history, reports, exports, audit and settings. |
| Shared backend API | NestJS exposes versioned REST commands and queries. PostgreSQL is the authoritative relational store, with Prisma for data access and SQL migrations for database safeguards. AWS is the proposed hosting environment for the web and API services, managed database, secure artifacts and operations. |

Keep one modular API and one transactional database for the pilot. Confirmations update shipment, crate assignment, custody and audit together after checking current versions and scope. Stable command IDs guard retries. Background work can handle printing, exports and notifications separately. Test actual volumes and database performance before scaling. Review isolation, residency and ownership before adding any other organization. [Architecture](ARCHITECTURE.md) · [Infrastructure](INFRASTRUCTURE.md)

## Core entities and rules

| Entity group | Purpose and implementation constraint |
| --- | --- |
| Organization, account, membership, role, location grant | FarmMate membership and authorized location determine available resources and actions. Grants carry their scope. Location trees must reject cycles. |
| Crate, crate type, QR identity | Unique permanent identity with normalized human code, stable QR token, condition and tare. A reprint preserves identity. Retirement retains history. |
| Driver, vehicle, shipment and shipment item | Capture transport context and versioned expected manifest. Draft items are not reservations. Enforce a single active assignment per crate in the database. |
| Receipt batch and receipt item | Identify the accepted subset for a shipment, prevent duplicate accepted receipt and preserve the relationship to the original manifest. Confirmed receipt releases only each accepted crate's assignment. |
| Scan observation, movement and exception | Record an observation without changing custody. Record each accepted custody change as an auditable movement. Unexpected, missing, damaged or disputed crates are managed by cases and approved actions. |
| Weight measurement, session, command receipt and audit | Preserve tare snapshots and decimal measurements, revocable access and durable evidence of command and data changes. |

Keep last observed location, last confirmed location, custodian, active shipment and intended destination separate in data and UI. Use append-only movement history and audited corrections. A duplicate scan adds no quantity. Enforce reviewed versions, a stable command ID and a durable result. A lost response has an unknown outcome until the same attempt is recovered. Never apply last-write-wins to custody. [Database](DATABASE.md) · [API](API_SPEC.md) · [Business rules](BUSINESS_RULES.md) · [State machines](STATE_MACHINES.md)

## Roles, approved decisions and scope

- **Company administrator** manages approved membership, roles and scope under company oversight. **Operations managers** oversee authorized records and interventions. **Warehouse officers, regional supervisors and farm supervisors** perform scoped field work. **Drivers** scan assigned crates, report missing, damaged or unexpected crates and acknowledge pickup as evidence. **Auditors** use scoped read views, with any export capability separately authorized subject to module rules.
- **G1.1–G1.3.** FarmMate is the confirmed pilot company. Use individual accounts, explicit roles and location scopes, explicit descendant or company-wide access, backend checks and audit. Delegation is bounded by the delegator's permissions. Self-grants are blocked. Departing members lose access and active sessions promptly. The roster approver remains **PENDING FORMAL CONFIRMATION**. The illustrative administrator has no authority.
- **D03.** Drivers do not independently confirm custody. The authorized origin officer confirms dispatch and handover. Record the linked driver as custodian where applicable. Unlinked-driver details remain open.
- **D13.** An authorized origin planner or operator prepares shipments. One dispatch-authorized origin officer can verify and confirm. A receipt-authorized destination officer confirms receipt. All confirmations are authenticated and auditable. A second verifier is optional for the initial pilot.
- **D16, driver changes and disputes.** Before dispatch, amend the draft and re-verify. After dispatch, record substitutions and disputes as cases with reasons and evidence. Any custody change requires a separate authorized and audited action. Other exception procedures remain pending.

The proposed pilot is one confirmed FarmMate route with scoped participants and a physical-device/label validation plan. Actual sites and participants are pending. Proposed deferrals include independent companies and cross-company custody, GPS, independent driver confirmation, routine shipment-free movements, offline custody confirmation, routine direct reversals, multi-leg routing, loss write-off and shared-device offline storage without approved controls. [Decision register](DECISIONS.md) · [Pilot readiness](PILOT_READINESS.md)

## Open decisions and UX direction

Formal roster authority is the open Gate 1 condition. Gate 2 must validate the physical outage procedure and confirmation feasibility (D09), route/device boundaries (D11) and whether weight gates dispatch or receipt (D04). Later decisions include tare rules and label testing (D02/D12), moves and returns (D06/D07), damage and missing-crate closure (D08/D10), remaining participant, access and exception rules (D13/D14/D16), and command/replay details (D15/D17). Record the GPS decision (D05) as an explicit scope choice.

Mobile navigation is Home, Shipments, Scan, Activity and Account. Scan remains the primary action. Use distinct states for local capture, pending sync, server acceptance, rejection, conflict and unknown confirmation. Keep receipt and final reconciliation separate. Desktop prioritizes searchable lists, drill-down and review of effective access. Reuse statuses and an accessible component vocabulary. Field screens are designed for 320, 360, 390 and 430 px, with tablet and desktop layouts. [UI/UX](UI_UX_SPEC.md) · [Design system](DESIGN_SYSTEM.md) · [Mobile PWA](MOBILE_PWA_SPEC.md) · [Desktop administration](DESKTOP_ADMIN_SPEC.md)

## Roadmap, verification and security

| Phase | Output and proof |
| --- | --- |
| M0 readiness | Close pilot readiness conditions and align approved rules. The later local development authorization is recorded separately. |
| M1 | Foundation, database access model, membership, locations and audit. Prove server-enforced organization/site scope and revocation. |
| M2 | Registry, QR identity, labels, inventory and observations. Show stable identity through reprint and actual device/label compatibility. |
| M3 | Shipment drafts, dispatch, receipt, cases and authoritative movement events. Demonstrate partial receipt, concurrent confirmations and preserved custody for outstanding items. |
| M4 | Offline capture, synchronization, conflict recovery and consolidated custody history views. Demonstrate safe recovery from interrupted commands and queued events. |
| M5 | Reporting, weight/incidents as approved, security and operational readiness. Reconcile reports with authoritative records and exercise recovery. |
| M6 | Field acceptance and controlled pilot rollout. Use observed evidence and agreed thresholds to decide readiness. |

Use actual PostgreSQL integration tests for constraints and concurrent commands, workflow tests for normal and exception paths, device and printed-label trials, viewport and accessible interaction checks, and restore drills. The M0 checks are documentation checks. Browser, device, database and application results require working software. Enforce server-side scoped access, revocable sessions, audited writes, safe replay, minimized local data, private storage, protected downloads and environment-specific secrets. [Roadmap](ROADMAP.md) · [Testing](TESTING.md) · [Security](SECURITY.md)

## Exact next actions

1. Use the four pitch documents for the FarmMate presentation. Label walkthrough figures as illustrative and benefits as hypotheses.
2. Obtain formal confirmation of the participant roster approver and record the verified authority in D01 and Gate 1. Do not use the demonstration identity as approval.
3. Once Gate 1 closes, run the Gate 2 dispatch/receiving corridor walk-through with FarmMate staff. Record actual sites, devices and connectivity, physical handling during outages and the dispatch/receipt weight choice.
4. Record decision owners, accepted deferrals and milestone gates. Reconcile only approved changes into the relevant workflow, permissions, API, data model, UX and testing documents.
5. Continue local development using the separately authorized scope and the current implementation record. Obtain separate approval for field or operational use. Leave later business decisions with their dependent milestones.

## Document index

| Purpose | Canonical documents |
| --- | --- |
| Start and operating constraints | [README](../README.md), [Repository instructions](../AGENTS.md), [Implementation status](IMPLEMENTATION_STATUS.md) |
| Approval and business scope | [PRD](PRD.md), [Product definition](PRODUCT_DEFINITION.md), [Decisions](DECISIONS.md), [Pilot readiness](PILOT_READINESS.md), [Final blueprint review](FINAL_BLUEPRINT_REVIEW.md) |
| Technical design | [Architecture](ARCHITECTURE.md), [Architecture audit](ARCHITECTURE_AUDIT.md), [Database](DATABASE.md), [API](API_SPEC.md), [Security](SECURITY.md), [Infrastructure](INFRASTRUCTURE.md), [Offline sync](OFFLINE_SYNC.md) |
| Operations and UX | [Business rules](BUSINESS_RULES.md), [State machines](STATE_MACHINES.md), [Roles](USER_ROLES.md), [Operational workflow review](OPERATIONAL_WORKFLOW_REVIEW.md), [Journeys](USER_JOURNEYS.md), [Screen inventory](SCREEN_INVENTORY.md) |
| Delivery | [Roadmap](ROADMAP.md), [Testing](TESTING.md) |
| Pitch | [Brief](FARMMATE_PITCH_BRIEF.md), [Deck outline](FARMMATE_PITCH_DECK_OUTLINE.md), [Illustrative demo](FARMMATE_PRODUCT_DEMO_SCRIPT.md), [FAQ](FARMMATE_PITCH_FAQ.md) |
