# CrateTrack product definition

CrateTrack gives FarmMate field staff a fast way to identify crates, prepare shipments and confirm physical handovers. Managers use the same records to track inventory, investigate discrepancies and review changes. The mobile PWA, desktop management interface and backend API are three layers of one platform with shared identities, permissions and operational data.

**Pilot readiness — APPROVED WITH CONDITIONS. Gate 1 open. Gate 2 not started.** Local development and fictional-data testing are authorized. FarmMate is the confirmed pilot company. Formal roster authority remains pending. Operating choices remain subject to their [decision gates](DECISIONS.md) and [pilot readiness process](PILOT_READINESS.md).

## Business case

When crate codes, loading lists and receiving counts live in different records, staff must match them across handovers. A discrepancy in a total may hide which crate is outstanding, where it was last confirmed and who should follow up. FarmMate's current tools, process, volumes and baseline are pending confirmation. CrateTrack proposes to connect each crate's identity to its shipment and receipt history so the same evidence is visible to authorized field staff and managers.

Expected value includes fewer manual lookups, clearer responsibility at each handover and quicker visibility into outstanding crates. Validate these hypotheses on a representative route. Compare steps and time spent identifying crates, completeness of custody records, time to surface discrepancies and agreement with physical counts. These are proposed benefits. No measured FarmMate results or savings have been established.

## Three connected layers

| Layer | User value | Design scope |
| --- | --- | --- |
| Mobile PWA | Identify a crate in one scan and complete field work with minimal typing. | Scan, register, dispatch, receive, handle partial deliveries, report exceptions, view custody, record approved weights and recover interrupted work. |
| Desktop management | See what needs attention, find the underlying records and manage approved changes. | Overview, inventory, crate profiles, shipment and custody records, locations and fleet, staff and permissions, weights, incidents, reports, audit and settings. |
| Backend API | Provide a consistent result regardless of interface or connectivity history. | Authentication, authorization, identity, workflow validation, audited updates, scoped reports and replay. |

Mobile and desktop use the same server session and membership on the same origin. The active location is selected from eligible scopes. Both surfaces call the same versioned REST API. Presentation may vary by device and role. Eligibility and mutation outcomes always come from the server. On mobile, cache authorized context and local observations when permitted, with visible provenance and freshness. [Architecture](ARCHITECTURE.md) · [Mobile PWA](MOBILE_PWA_SPEC.md) · [Desktop management](DESKTOP_ADMIN_SPEC.md)

## Backend responsibilities

| Domain | What the interface asks for | What the backend owns |
| --- | --- | --- |
| Identity and access | Sign in, select permitted location, inspect or change a grant. | Session validation and revocation, organization and location authorization, delegation boundaries and grant audit. |
| Crates, inventory and QR | Register or resolve a crate, view status, generate/download/reprint labels. | Immutable crate and QR identities, uniqueness, visibility, permanent identifier lookup and print artifact authorization. |
| Logistics and custody | Save a draft, preview a manifest, confirm dispatch or receipt, reconcile discrepancies. | Eligibility, versions, atomic assignments and custody changes, receipt batches, command deduplication and append-only movements. |
| Incidents and weight | Report damage or missing stock, view or record a measurement, manage permitted evidence. | Scope, case linkage, evidence validation, tare snapshot and authoritative net calculation. |
| History, reports and administration | Search timeline, filter inventory, export a scoped report or inspect audit events. | Field and record visibility, consistent counts, authorized downloads and audited administration. |
| Offline synchronization | Fetch authorized context, submit allowed events and recover an interrupted confirmation. | Per-event validation and deduplication, rejection/conflict outcomes and retrieval of an authorized definitive command result. |

Screen requests use the existing [API specification](API_SPEC.md) as the contract baseline. Named screens and future interaction needs do not establish new endpoints or authorize implementation.

## Operating safeguards

- The crate ID and QR identity are permanent. A scan records an observation. Custody changes require an accepted transaction and appear in auditable movement history.
- Draft manifest entries do not reserve crates. A crate can have only one active shipment assignment. Duplicate scans and retries cannot increase accepted quantities.
- Receiving applies only to the accepted subset. Unexpected crates become exceptions. Outstanding crates keep their previous confirmed custody and active assignment.
- Local capture, sync acceptance and custody confirmation have distinct UI states. The server validates current scope and versions. Custody never uses last-write-wins.
- The interface presents server-authorized actions and fields. It must still handle stale grants and rejected commands. The approved M1 access principles do not grant module-specific permissions.

## From registration to management reporting

1. **Register and label.** Register a crate once with its permanent identity. Generate and print a QR label for that identity. A replacement label keeps the original QR identity. Repeat scans look up the same record.
2. **Plan and dispatch.** An authorized origin planner or operator creates the shipment and assembles the manifest. One dispatch-authorized origin officer verifies and confirms. The driver may acknowledge pickup as evidence, and the confirmed handover records a linked driver as custodian where applicable. If the driver changes, re-verify a revised draft before dispatch or record an evidence-backed case after dispatch. A separate authorized, audited action is required to change accepted custody.
3. **Receive and reconcile.** The destination officer confirms only the physically accepted subset. A partial receipt leaves outstanding crates assigned and in their prior custody. Missing and unexpected crates go to exceptions, and damaged crates can be reported for authorized follow-up. Final reconciliation is separate. Record weights at whichever steps FarmMate approves, with the historical tare value preserved.
4. **Review and improve.** Authorized managers open the crate timeline, shipment receipt history or scoped report to compare accepted items, outstanding items and issues. If a confirmation response is lost, recover the original attempt before repeating it. [Approved decisions](DECISIONS.md) · [Operational workflow review](OPERATIONAL_WORKFLOW_REVIEW.md)

## Pilot product boundaries

The pilot rules for driver authority, dispatch and receipt sign-off, and driver substitutions and disputes are approved. Weight gates, physical outage handling, unlinked-driver custody details, physical treatment of damaged/unexpected crates and loss closure remain open. The designs expose related actions only when authorized and applicable. GPS and cross-company custody are outside the proposed pilot design unless explicitly approved.

Completion evidence for the implemented product will include a full shipment with a partial and late receipt, a duplicate scan and lost-response replay with one accepted movement, denial across unauthorized scopes, label reprint identity preservation, and real-device tests of the field workflow. [User journeys](USER_JOURNEYS.md) · [Testing](TESTING.md)
