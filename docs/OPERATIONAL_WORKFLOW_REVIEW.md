# CrateTrack operational workflow review

**M0 — APPROVED WITH CONDITIONS. Gate 1 open. Gate 2 not started. M1 NOT AUTHORIZED.**

FarmMate is confirmed as the pilot organization. Actual roster authority is **PENDING FORMAL CONFIRMATION**. This document and tabletop review reflects the pilot approvals for D03 driver authority, D13 dispatch and receipt sign-off and the driver-change/dispute portion of D16. Other proposals remain approval-bound. The [pilot readiness workshop](PILOT_READINESS.md#operational-decision-workshop) tracks decisions.

## Sources and decision boundaries

Reviewed [Decisions](DECISIONS.md), [Pilot readiness](PILOT_READINESS.md), [Final blueprint review](FINAL_BLUEPRINT_REVIEW.md), [Product definition](PRODUCT_DEFINITION.md), [UI/UX specification](UI_UX_SPEC.md), [User journeys](USER_JOURNEYS.md), [Screen inventory](SCREEN_INVENTORY.md), [Design system](DESIGN_SYSTEM.md), [Mobile PWA](MOBILE_PWA_SPEC.md) and [Desktop administration](DESKTOP_ADMIN_SPEC.md). Cross-checked [Architecture](ARCHITECTURE.md), [Database](DATABASE.md), [API](API_SPEC.md), [User roles](USER_ROLES.md), [Business rules](BUSINESS_RULES.md), [State machines](STATE_MACHINES.md), [Security](SECURITY.md), [Offline synchronization](OFFLINE_SYNC.md), [Testing](TESTING.md), [Roadmap](ROADMAP.md) and [Implementation status](IMPLEMENTATION_STATUS.md).

**Approved foundation:** one FarmMate pilot company, individual accounts, explicitly scoped roles and site access, backend enforcement, bounded delegation, no self-grants, auditable access changes and prompt revocation. **Existing custody requirements:** identifiers and QR identities are permanent. Observations do not move custody. Accepted receipt moves only the accepted crates. Outstanding crates retain custody and active assignment. Unexpected crates enter exceptions. An active assignment is unique per crate. History is auditable. **Pending policy:** authority and workflow details proposed below require FarmMate approval before the affected implementation.

## A. Roles and authority

The table is a proposed action-level reading of the role matrix. Each role needs an active membership and applicable resource grant. An action can be available only through an explicitly granted role at its approved site or organization scope. Independent permissions from two roles at different sites cannot be combined to widen scope.

| Role | View | Create | Edit | Confirm | Boundaries and scope | Delegation |
| --- | --- | --- | --- | --- | --- | --- |
| Company Administrator | Authorized organization administration, access history and permitted operational records. | Memberships, roles, grants and location configuration within explicit authority. | Review or revoke grants, deactivation and authorized configuration. | Administrative changes with audit. Operational confirmation requires a separate eligible action and scope. | Explicit FarmMate organization grant. Preserve historical records and bar self-grants and cross-company access. “Company Administrator” is the business role reviewed here. Map it to the blueprint administrator capabilities before implementation. | May delegate bounded site administration under approved G1.3 and retains oversight. |
| Operations Manager | Scoped stock, shipments, cases, reports and permitted staff information. | Authorized shipment drafts, cases and export requests. | Scoped drafts, cases and applicable logistics settings. | Dispatch, receive or reconcile only with the specific capability, applicable site and approved role in that workflow. | No automatic company-wide access, write-offs or retrospective movement edits. | Site access delegation only if explicitly delegated and within own authority. |
| Warehouse Officer | Authorized warehouse inventory, dispatch/receipt records and relevant exceptions. | Shipment drafts, scans, registration and discrepancy reports where granted. | Own scoped drafts and permitted intake fields before confirmation. | Origin dispatch and destination receipt when granted. | Approved site only. No original-manifest edits after dispatch, independent write-off or case disposition without explicit permission. | No by default. |
| Regional Supervisor | Authorized regional sites and explicitly included descendants, related shipments and exceptions. | Scoped drafts, scans and cases where granted. | Scoped drafts and case triage where granted. | Dispatch/receipt only at a covered site with capability; reconcile only with separate grant. | No automatic access to descendants, other regions or audits outside scope. | No by default. A separately delegated site manager acts only under approved G1.3. |
| Farm Supervisor | Farm site and explicitly granted related sites, deliveries and local cases. | Receipt observations, local cases and authorized shipment drafts for returns/transfers. | Scoped drafts and permitted pre-confirmation intake fields. | Destination receipt or farm dispatch after specific grant. | No approval outside granted sites, unresolved-loss closure or privilege administration through this role alone. | No by default. |
| Driver | Minimal active assignment context: route, permitted shipment reference and own observations. | Approved assignment-scoped scans, missing/damaged/unexpected crate reports and pickup acknowledgment as evidence. | Local unsubmitted entries. Corrections to submitted evidence need a linked record and approved rules. | No dispatch, receipt, reconciliation or independent custody confirmation in the pilot. | No registration/import/labels, manifest changes, wider inventory, unrelated staff data or custody mutation. Access ends with assignment subject to approved historical reads. | No. |
| Auditor | Read-only scoped crate, shipment, receipt, movement, incident, report and audit views. | No operational creation. Export request only with a separate scoped export grant if approved. | No operational edits, corrections, case decisions or permission changes. | None. | Field-level masking and location scope apply to lookups, aggregates, files and downloads. Record audit activity without changing operational records. | No. |

The [role matrix](USER_ROLES.md) now separates driver evidence and auditor reads from custody mutations. Driver fields, historical visibility, alternate actors and auditor export scope remain approval-bound under the remaining participant and resource rules.

## B. Dispatch and driver handover

1. **Prepare.** A shipment planner with an approved origin grant creates the draft. Record permitted origin, destination, purpose, eligible receiver, assigned driver and vehicle, and expected arrival. The actor comes from the session. D13 determines eligible parties and alternate sign-off. A draft carries no active crate reservation.
2. **Load and verify.** An origin operator scans crates into the draft and compares the physical load with the reviewed distinct manifest, including ineligible, already assigned, duplicate and excluded scans. The approved pilot permits one dispatch-authorized origin officer to verify and confirm.
3. **Confirm.** An authorized origin officer checks that the approved physical handover has occurred and submits the reviewed versions under a stable command ID. The server rechecks origin, grant, crate eligibility and assignment, and commits shipment state, assignment, custody movement and audit together. Confirmed location stays at the last verified origin in transit, with intended destination shown separately. A driver acknowledgment may supplement evidence under D03. It does not confirm a transaction.
4. **Record the custodian explicitly.** On accepted origin confirmation, record the linked driver as custodian where applicable. Assignment, custody and acknowledgment are separate facts. Unlinked-driver custody details and physical outage procedures remain open under D03 and D09.
5. **Handle driver substitution.** Before dispatch, an authorized origin operator changes the draft and re-verifies the manifest and handover. After dispatch, record a proposed replacement, reason, prior/new driver and physical evidence in an exception. Updating a driver assignment alone leaves custody unchanged. If a post-dispatch custody change is approved, use a separately authorized, versioned and audited handover or correction that preserves the original movement and active crate assignments. Otherwise escalate and do not enable a silent replacement action. D16 defines the responsible actor and fallback for breakdown or refusal.
6. **Dispute a handover.** Record reporter, shipment, affected crate IDs, reported time/site, what was claimed, and permitted evidence. Keep verified custody and manifest intact while an authorized investigator reviews. Record adjudication and link any separately accepted custody correction. A case note or a scan cannot reverse dispatch.

This follows the existing separation of actor, confirmed custodian and current assignment. The API and data implications for handovers are listed under [Cross-document findings](#cross-document-findings).

## C. Receiving and reconciliation

An authorized destination officer opens the expected manifest, compares distinct arriving crates, reviews the subset and confirms the batch. Final reconciliation is a separate action. An accepted receipt commits destination custody and releases the received crate's active assignment together. Validation checks that every receipt item and manifest item belong to the same shipment and organization.

| Scenario | Proposed operating treatment | Expected server effect |
| --- | --- | --- |
| Full delivery | Review all expected, eligible crates and record approved discrepancy information. Confirm receipt; use separate reconciliation once closure requirements hold. | Every accepted manifest item receives exactly one accepted receipt. Shipment becomes received when all expected items are received. |
| Partial delivery or late arrival | Confirm only crates physically accepted now. Show accepted and outstanding counts. Scan later arrivals into a new batch. | Only accepted crates change custody. Others remain assigned and in prior custody. |
| Missing crate | Flag the outstanding manifest item and record evidence of what arrived. Open or link a missing case. | No receipt for the missing item. Keep assignment and prior custody until a later accepted action. |
| Unexpected crate | Keep it out of the receipt selection. Record an observation/exception and follow the approved physical segregation procedure when established. Avoid exposing unrelated crate data. | Do not add it to the expected manifest or transfer custody. |
| Damaged expected crate | If physically accepted, recommend a receipt plus authorized hold in the same transaction. For refused or disputed physical acceptance, record a case and escalate. | Accepted crate changes custody and, if authorized, enters hold. Other crates and refused or unconfirmed items retain their previous state. |
| Duplicate scan or overlapping confirmations | Show duplicate or already-received status. If tablets compete, refresh and review after a stale-subset conflict. | Repeated reads do not add quantities. Same-key retries return the original result if permitted. A second command cannot receive the same item again. |
| Incorrect shipment assignment | If a scanned crate belongs to another shipment, present a scoped reason or generic exception. Check both manifests and refer to an authorized investigator. Correct an unconfirmed draft through the draft flow only. | No automatic reassignment, release or custody correction. For confirmed data use a separately approved transaction linked to the case and preserving the single-assignment invariant. |
| Disputed receipt | Keep evidence of what was claimed and accepted. Scope the dispute to the affected crates or batch. Use an adjudicated adjustment for any established correction. | A dispute flag cannot roll back a committed movement or move an unconfirmed crate. |
| Return or transfer | Recommended default uses the same prepare, dispatch, receive and reconcile sequence with the relevant purpose and permitted sites. D06/D07 govern lightweight moves and return linkage. | Standard assignment and receipt safeguards apply. Preserve outbound records and link returns only through the approved relationship. |

**Illustrative tabletop example.** A dispatch includes crates A and B. The destination sees A twice and finds unexpected C. Confirming A creates one movement and releases A's assignment. B remains assigned under its prior transport custody. C opens an exception without shifting custody. Later receipt of B adds its own movement. Reconciliation still depends on the approved treatment of C and other blocking cases.

## D. Weight requirements and corrections

FarmMate's weighing policy is **PENDING USER DECISION**. Recommend optional capture for the pilot unless operations and quality identify a purpose, equipment and responsible operator requiring a dispatch or receiving gate. D04 must specify each step independently, eligible purposes, acceptable exceptions and physical fallback when the scale or network is unavailable. If both stages collect a weight, record two contextual measurements. Do not replace the dispatch measurement with the receiving measurement.

| Data or action | Proposed handling |
| --- | --- |
| Gross, tare and net | Gross is loaded weight. Tare is the approved empty crate weight. Net is gross minus the tare snapshot, calculated server-side using decimal values. Validate units, gross at least tare, approved bounds and rounding. |
| Tare assignment | D02 recommends seeding the individual value from its crate type with an audited measured override. Capture the value used at the time of measurement so later tare edits do not change historic net amounts. |
| Record weight | A specifically authorized operator records gross in approved context at the relevant site. Show tare snapshot and net preview. A valid measurement result is server-confirmed. A locally saved note is provisional until validated. |
| Correct weight | Recommend an explicitly authorized manager or designated quality role with the relevant site grant, reason and link to the original. Store original and correction as historical records. Agree how reports select the current effective value. An edit to a crate's default tare applies only to future measurements. |

## E. Connectivity, uncertain confirmation and replay

These scenarios are proposed behavior for later validation. No Gate 2 field evidence is claimed. Before a physical movement can proceed without a definitive result, FarmMate must approve the outage procedure separately under D09. D11 defines participating sites/devices and D17 governs local access and data retention.

| Scenario | Safe local work | Server-confirmed work and recovery |
| --- | --- | --- |
| No internet before dispatch | With a previously initialized, in-scope context, prepare a local draft and record observations. Without valid context, show online sign-in required and pause. | Eligibility and final dispatch wait for server validation. No custody transfer from local work. |
| Connection lost during scans | Keep distinct scans, manual input and timestamped notes under stable event IDs. Flag uncached identities as unverified. | Recheck context and manifest versions on reconnect before confirming. |
| Connection lost after Confirm | Persist the command ID, reviewed payload and location. Show confirmation outcome unknown with last verified status. | Recover the exact attempt under the original key and current authorization. A result may have committed even when the device received no response. |
| Repeated confirmation attempts | Provide recover/retry for the same unresolved attempt and block a fresh confirmation until definitive. | Server deduplicates by command identity and validates the request fingerprint, including material scope. Return the existing result when permitted or a conflict if input differs. Only one accepted custody transition. |
| Offline receiving | Capture observations and notes against an authorized recent cached manifest; show that counts are provisional. | Receipt, authoritative hold and reconciliation wait. Keep prior custody until server acceptance. |
| Reconnect after queued work | Show per-event pending, accepted, rejected or conflict status. Ask the original actor to reauthenticate where required. | Replay only allowlisted events. Resolve unknown attempts before allowing new confirmation, and re-review changed permissions or versions. Use no last-write-wins. |

## F. Missing and damaged crate cases

| Step | Recommended missing-crate path | Recommended damaged-crate path |
| --- | --- | --- |
| Report | A scoped receiving operator flags an outstanding expected manifest item or links new evidence to its open case. Record who, when, where and affected shipment/crate. | A granted actor reports suspected damage with condition description and permitted evidence. The report is evidence. |
| Investigate | Recommend a destination operations case owner who coordinates with origin and driver. Check dispatch, scans, receipt batches and late arrivals. Escalate unresolved disputes to an explicitly designated authority. | Recommend an authorized site inspector or designated supervisor classifies and places or authorizes a hold. During a physically accepted receipt, use the approved hold path with the receipt. Identify authorized inspection, quarantine and repair roles under D08. |
| Resolve or close | A granted reconciliation actor can close the case with evidence of confirmed receipt or another approved finding. Formal final loss disposition, release of assignment and abandoned-item closure require a distinct approved authority and workflow. Pending that choice, keep loss open. | An authorized inspector records disposition. After repair, reinspection and a release decision record actor, reason, outcome and time. Prevent reuse while a hold is active. Retired identity stays retired. |
| Correct history | Link decisions, evidence and any accepted compensating event. If a crate is found later, use the approved receipt or recovery workflow for its current state. | Preserve original condition, hold, inspection and release evidence. A correction appends a new event with rationale. An edit cannot erase damage history. |

## G. Auditor access

Proposed auditor access is read-only for explicitly allowed organizations, locations, records and fields. Provide shipment history, accepted movements, separately identified observations, case decisions and access changes within the granted scope. Capture actor, event time, reason and linked evidence subject to field rules. Use a separate export grant where needed. Recheck scope when creating and downloading exports and log export access. Read-only operational access can include requesting a controlled export without changing shipment or crate records. Under D14, FarmMate must decide which history remains visible after location or role changes and whether auditors need any exports in the pilot.

## Cross-document findings

| Finding and evidence | Required clarification before dependent work |
| --- | --- |
| The original role matrix mixed driver or auditor reads with mutation rows. [User roles](USER_ROLES.md) and the [UX review](UI_UX_SPEC.md) now distinguish those actions. [Database](DATABASE.md) leaves the detailed effective permission contract open. | Bind grant, role, scope and membership in the API and data design. Specify revocation, assignment end behavior and history read tests. D14 module rules pending. |
| The pilot approves driver acknowledgment and an evidence-backed case for substitution after dispatch. The [API](API_SPEC.md) and [Database](DATABASE.md) still need finalized contracts for evidence and any separate custody change. | Define actor/driver/custodian separation, prior/next links, versions, physical evidence, authorization, movement and audit. Surface in S05/D07 and S06. D03/D13/D16. |
| Draft API and workflows refer to reviewed crate versions but leave their source and exact atomic behavior open. Receipt rows need a same-shipment integrity link across receipt batch and manifest item. [API](API_SPEC.md) · [Database](DATABASE.md) · [State machines](STATE_MACHINES.md) | Freeze dispatch manifest at acceptance; define version rechecks, lock order and active assignment uniqueness. Define a same-shipment receipt relationship plus one accepted receipt per manifest item. Specify overlap, conflicts and same-key replay before wiring M06/M07/S07. D15. |
| Returns mention an outbound relationship without field/cardinality in the data/API plan. Wrong-shipment intake, refusal and cases after reconciliation lack complete command paths. [Business rules](BUSINESS_RULES.md) · [API](API_SPEC.md) · [Screen inventory](SCREEN_INVENTORY.md) | Define approved return reference behavior and evidence. Specify scope and timing for creating cases and compensated recovery. Exclude direct reversals until approved. D06/D07/D10/D16. |
| [J11](USER_JOURNEYS.md#j11--record-crate-weights) and S08 expect measurement correction or history links. The API sketches creation only, while the data plan stores tare snapshot but no explicit correction linkage. | Document scoped read/list, correction link and reporting of the effective value. Include unit, bounds and tare policy before implementing the conditional weight step. D02/D04. |
| The case UI and D13 incident queue need case assignment, sufficient evidence links and hold/release workflows. The API sketches resolution, and D10 leaves loss disposition open. [API](API_SPEC.md) · [Database](DATABASE.md) · [Screen inventory](SCREEN_INVENTORY.md) | Define explicit case assignment/escalation and condition/hold commands, event history and authority. Keep write-off and later recovery unavailable until approved. D08/D10/D16. |
| S07/M09/M10 show an unknown confirmation result and recovery. The API documents same-key replay, while a dedicated status operation is unspecified. The event allowlist and conflict transition details remain open. [Offline synchronization](OFFLINE_SYNC.md) · [Mobile PWA](MOBILE_PWA_SPEC.md) | Use same-key recovery as the baseline. Specify retention, resource visibility after custody moves and replay behavior after revocation. If a separate status operation is chosen, define its scope and consistency. D09/D15/D17. |
| D08 hierarchy impact preview, D10 delegation review, D14 export jobs and D16 settings have UI intent with partial or missing API contracts. [Desktop administration](DESKTOP_ADMIN_SPEC.md) · [Screen inventory](SCREEN_INVENTORY.md) · [API](API_SPEC.md) | Specify hierarchy preview and auditable grant changes before enabling those controls. Document export requester scope, result/download lifecycle and editable settings before implementation. Enable only supported actions. D11/D14. |

In this table, screen IDs such as D13 and D16 refer to the [screen inventory](SCREEN_INVENTORY.md), while the final IDs in the actions column refer to the [decision register](DECISIONS.md).

## M0 blockers and proposed pilot exclusions

- **M1 authorization remains blocked** by formal roster authority under D01, Gate 2 pilot feasibility for D04/D09/D11, accountable approval and milestone gates, source specification updates for accepted decisions, and explicit M1 authorization. The Gate 1 access foundation under D14 is approved. Module-specific authorization is still pending.
- **Before dependent work:** D02/D12 and the relevant D15–D17 portions affect M2 registration and observations. D03/D06–D08/D10/D13–D16 affect M3 logistics. D09/D11/D17 affect M4 offline behavior and other applicable gates. Weight scope can pull D04 rules earlier if required at dispatch/receipt.
- **Recommended deferrals pending approval:** independent companies and cross-company handoffs, GPS tracking, driver-only confirmation, routine shipment-free moves, offline custody confirmation, direct dispatch reversals, multi-leg rerouting, loss write-off and shared-device offline storage without an approved policy. Scope decisions and sequencing belong in the workshop.

## Demonstration identities

All examples below are **DEMO ONLY**. They represent fictional users, carry no company authority and must stay separate from pilot and production access.

| Fictional label | Test address |
| --- | --- |
| FarmMate Pilot Administrator | `farmmate.admin@example.test` |
| Warehouse Officer 001 | `warehouse.001@example.test` |
| Farm Supervisor 001 | `farm.001@example.test` |
| Driver 001 | `driver.001@example.test` |
| Auditor 001 | `auditor.001@example.test` |
