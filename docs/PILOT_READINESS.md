# CrateTrack M0 pilot readiness

**Pilot readiness remains at M0. Blueprint verdict: APPROVED WITH CONDITIONS.** Local development and fictional-data testing were separately authorized on 2026-12-04. Pilot, production and operational use remain subject to the gates below.

Use this document to record pilot approvals in order. FarmMate is confirmed as the pilot company. Actual roster authority is **PENDING FORMAL CONFIRMATION**. This checklist governs pilot readiness. The [implementation status](IMPLEMENTATION_STATUS.md) tracks the separately authorized local build. See the [final blueprint review](FINAL_BLUEPRINT_REVIEW.md) and [decision register](DECISIONS.md).

| Gate | Exit evidence | Status |
| --- | --- | --- |
| 1. Pilot organization and access model | Approved D01 and M1 foundation of D14, including the organization boundary, eligible roster and access administration rules. | Open. FarmMate confirmed. Actual roster authority is PENDING FORMAL CONFIRMATION. |
| 2. Dispatch, receiving and connectivity | Representative dispatch/receive corridor walked through with operators. Record evidence for D04, D09 and D11, including the weight decision, physical outage procedure, participating sites, devices and browsers. | Not started. Awaiting Gate 1 completion. |
| 3. Decision owners and milestone gates | Confirm accountable owners, required approvals, pilot inclusions/deferrals and deadlines for the 17 decisions. | Pending Gates 1–2 discussion |
| 4. Source specification updates and authorization | Reconcile source documents to approved decisions, verify consistency, and obtain separate explicit M1 authorization. | Pending Gates 1–3 |

## Gate 1 — Pilot organization and access model

| Item | Recorded decision | Rationale | Status |
| --- | --- | --- | --- |
| G1.1. Pilot company and eligible users (D01) | Operate within FarmMate as the one approved company. Every participant must have an individual account. Drivers, auditors, contractors and temporary staff require explicit approval before access. A second independent company requires an approved data-sharing and crate-ownership model. | Establishes who may participate and controls access to pilot records and crate custody data. | FarmMate confirmed. Illustrative placeholder supplied. Actual roster approver: PENDING FORMAL CONFIRMATION. |
| G1.2. Roles, multiple assignments and site grants (M1 D14) | Allow multiple roles per account. Assign roles explicitly and bind each role to its approved location scope. Require explicit subordinate-location and company-wide access. Staff at several sites get access only to approved sites. Enforce permissions on the backend independently of frontend controls. Audit all role and location grant changes. | Lets staff cover approved responsibilities across sites while preserving each role's scope and an audit trail. | Approved. |
| G1.3. Delegation and revocation (M1 D14) | The designated company administrator manages access and oversees delegation. Site managers may receive limited grant/revoke authority within explicitly assigned locations. Delegation cannot exceed the delegator's permissions. Users cannot grant themselves additional privileges. Audit grants, revocations, delegation changes and membership deactivation. Review and remove obsolete grants on duty changes. When someone leaves, deactivate membership and promptly invalidate active sessions. | Supports site-level administration while retaining company oversight and a record of access changes. | Modified and approved with safeguards. |

- **Pilot company:** FarmMate, confirmed.
- **Actual roster approver:** `PENDING FORMAL CONFIRMATION`

### G1.1 demonstration data

| Field | Illustrative value |
| --- | --- |
| Participant roster approver | FarmMate Pilot Administrator |
| Role | Company Administrator |
| Account name | `farmmate.admin@example.test` |
| Status | DEMO / NOT A REAL ACCOUNT |
| Authority status | ILLUSTRATIVE ONLY — NOT FORMALLY APPROVED |

Use clearly fictional participant names and test accounts for any sample roster. Exclude real email addresses and personal information. The placeholder represents no actual FarmMate employee and grants no authority. Keep demonstration data separate from pilot and production authorization.

### Proposed M1 role boundaries

| Existing role | Proposed M1 permissions and scope |
| --- | --- |
| Super Administrator | Manage the approved organization’s memberships, roles, location hierarchy and grants with explicit organization-wide authority. |
| Operations Manager | Read or manage locations as explicitly granted. Manage eligible staff grants only if delegated, at granted sites and within the approved delegation rules. |
| Warehouse Officer, Regional Supervisor, Farm Supervisor | Sign in and access their granted location context. Approve descendant access per assignment. Operational mutations are decided with the relevant module. |
| Driver | Individual sign-in if included. No site administration. Shipment assignment and scan permissions are subject to D03 and D13. |
| Auditor | Explicitly scoped read access to authorized locations and available audit information. Report and export permissions require separate approval. |

The user recorded the Gate 1 decisions on 2026-12-03. The role-by-role capability details above are proposed where the approval did not specify them. Later shipment, cache and historical visibility rules remain subject to their module gates. Gate 1 stays open until the actual roster approver is formally confirmed.

## Gate 2 — Dispatch, receiving and connectivity

### Proposed dispatch walkthrough

1. A named operator authenticates and selects an authorized origin.
2. The operator opens **Dispatch**.
3. Select an existing draft or create the shipment with its intended route, receiver, driver, vehicle, purpose and arrival details.
4. Scan crates into the draft. Show already-scanned, unknown, ineligible and already-assigned items.
5. Review the distinct crate list and any exclusions.
6. Record weights if required by the approved D04 policy. Show whether required weights or other inputs are missing.
7. Review the shipment and confirm with the original command ID and reviewed versions. The server checks membership, scope, current crate state and active assignment.
8. On server acceptance, record dispatch, active assignments, custody and audit in one transaction. Show in-transit status, intended destination and the last confirmed location. If the result is unknown, follow the recovery walkthrough before treating the dispatch as confirmed.

### Proposed receiving walkthrough

1. A named operator authenticates and selects an authorized destination.
2. Open the incoming shipment and its manifest.
3. Scan arriving crates.
4. Identify expected, already received, duplicate, unexpected, damaged and missing items. An unexpected scan is evidence for a case.
5. Record weights if required by the approved D04 policy.
6. Review and reconcile the physical delivery against the manifest. Choose the expected crates to accept and review discrepancies. Final shipment closure is a separate action.
7. Confirm the receipt batch using the original command ID and reviewed versions. The server rechecks scope and eligibility.
8. On server acceptance, transfer custody and release active assignment only for accepted crates. Missing or unconfirmed items remain under their prior custody and shipment. Record permitted damage holds and cases. Close the shipment only when the approved reconciliation rules are met.

### Outage tabletop simulation

These are expected outcomes under the proposed online-confirmation policy. They are paper scenarios for the pilot discussion. Actual site, browser and device tests are outstanding. The offline features described here are planned for M4. During any earlier online-only field trial, a loss of connectivity must pause the workflow unless an approved operational procedure is in place.

| Scenario | What the user sees and can record | What waits, how retries are handled and what custody shows |
| --- | --- | --- |
| G2-T1. Internet is unavailable before dispatch begins. | An initialized, eligible device can show the offline shell and permitted cached origin context. The operator may prepare a draft and record observations locally. On first use, expired local access or missing context, show the online sign-in requirement and pause. Local records carry stable IDs and a local/pending label. | Server draft creation and confirmation wait. Replay eligible observations once by event ID and require a fresh review of current state. The crate remains at its last confirmed location and custody. |
| G2-T2. Internet drops during scanning. | Keep saved scans visible and show which are local or pending. Continue on an eligible device with available storage. Flag uncached items as unverified and preserve the manual-entry path. | Queue accepted local captures under stable event IDs. On reconnect, replay pending observations and refresh versions before confirming. Scan capture changes no custody. |
| G2-T3. Internet drops immediately after Confirm. | Show “Confirmation outcome unknown” and retain the command ID, reviewed payload and context across reload. Disable a second fresh confirmation for that same attempt. | The server may already have committed. Recover through an authorized status or exact same-key retry after reconnect. Until the result is known, show the last verified state with a clear unknown-outcome indicator. Escalate handling under the approved physical procedure. |
| G2-T4. User retries because no response arrived. | Offer a retry of the original attempt and identify the related shipment or batch. Reauthentication must restore the original actor and scope. | Reuse the exact key and payload after current access checks. Replay a saved outcome if committed. Otherwise validate current versions and apply the command only once if still eligible. An unresolved, inaccessible or stale result goes to review. A new key is for a deliberately reviewed new action after the prior outcome is resolved. |
| G2-T5. Internet is unavailable during receiving. | With an eligible cached manifest, capture scans, physical condition and discrepancy notes locally. Mark counts and any weights as pending and the manifest as cached. Without usable context, pause in-app receipt and follow the approved site procedure. | Receipt confirmation, authoritative holds and shipment closure wait. Refresh the manifest, deduplicate observations by event ID, and review discrepancies online. Existing custody and assignments persist until server acceptance of the subset. |
| G2-T6. Connectivity returns after local scans accumulate. | Show pending, accepted, rejected and conflict counts. Ask the original operator to sign in if needed. Display updated shipment state and differences from the cached list. | Replay only allowed events under stable IDs, with current permission checks. If an earlier online confirmation is unresolved, recover it using its original ID before offering a fresh confirmation. Resolve stale versions through review. Confirmation updates custody only once. |

Catching up never uses last-write-wins for custody. The server checks current permissions, version and assignment invariants. Accepted observations and accepted custody commands stay distinct in the activity view.

### Field validation and Gate 2 evidence

| Required coverage | Candidate to confirm with operations | Evidence to record |
| --- | --- | --- |
| Origin dispatch station and loading point | One named origin and the place the operator actually scans and waits for release. **PENDING USER DECISION** | Network and connection type at the work point, typical outage length, who decides whether the vehicle may depart and what they do while confirmation is unknown. |
| Destination receiving and hold area | One named destination and the receiving bay or field collection point, including any approved holding area. **PENDING USER DECISION** | Ability to receive and segregate physical stock during an outage, missing/damaged case handling and the tolerated delay before system confirmation. |
| Route or handoff location | Any participating transfer or carrier handoff with weak coverage. Mark out of scope if the pilot uses only the two endpoints. **PENDING USER DECISION** | Representative dead zone, staffing and handoff responsibility, or an explicit scope exclusion. |
| Field phones and browsers | The actual pilot handsets at both endpoints, including a representative low-end Android handset. Proposed baseline is Chrome on Android in browser and installed mode. Include Safari on iOS and its installed mode if iPhones participate. Models, OS/browser versions and device sharing are **PENDING USER DECISION**. | Camera and manual entry, refresh and reload while offline, long scan queue, sign-out and reauthentication, all six outage scenarios, and actual browser versions used. |
| Office administration | The real browser used for support/audit at the pilot site. Proposed comparison is Chrome or Edge on the pilot desktop. Exact setup is **PENDING USER DECISION**. | Shipment and case visibility, audit lookup and who can resolve or escalate an uncertain confirmation. |

At M0, have an operator and a platform representative walk the same route with a synthetic A/B manifest and an unexpected C. Walk through disconnects before scan, mid-scan and after confirmation, then reconnect and retry. Record the participants, date, site, actual device/browser inventory, what physically happens to the crates, and whether both sites can wait for server confirmation. Repeat on the built app at the relevant milestone. Include a partial batch, duplicate after reconnect and an expired session. Use the [acceptance plan](TESTING.md) for later viewport and browser checks.

| Gate 2 decision | Approval evidence needed |
| --- | --- |
| D04 weight | Confirm whether any shipment purpose requires weight before dispatch, before receipt, at both or at neither. If required, capture available equipment, responsible role and what happens if a weight cannot be recorded. **PENDING USER DECISION** |
| D09 confirmation | Confirm whether both sites can wait for a definitive server result. Record allowed physical handling, escalation and unknown-result recovery. **PENDING USER DECISION** |
| D11 boundaries | Record actual sites, device/browser matrix, any shared devices and observed connectivity constraints. Record any excluded site or mode explicitly. **PENDING USER DECISION** |

## Gate 3 — Decision owners and milestone gates

No accountable owners have been confirmed for this table. The approval column lists sign-off responsibilities. The Gate 1 decisions are recorded above and reflected in D01 and D14 below. Other rows remain **PENDING USER DECISION**. Pilot scope is proposed unless explicitly approved. An M0 prerequisite blocks M1. Later decisions remain gates on their dependent work.

| ID and decision | Recommended default | Business owner | Technical owner | Required approval | Latest resolution | Blocks M1? | Proposed pilot scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D01. Organization boundary | FarmMate confirmed as the single pilot company with individual accounts and explicit participant approvals as specified in G1.1. | UNASSIGNED | UNASSIGNED | Actual roster approver: PENDING FORMAL CONFIRMATION | M0 | Yes, pending formal confirmation | FarmMate only. Any second independent company requires an approved data-sharing and crate-ownership model. |
| D02. Tare | Seed from type. Permit authorized audited per-crate overrides. | UNASSIGNED | UNASSIGNED | Operations and quality | Before M2 for registration. Before M5 or dependent weighing for rules. | No | Include per-crate tare. |
| D03. Driver handovers | Approved pilot driver authority. Assigned drivers scan, report missing, damaged or unexpected crates, and may acknowledge pickup as evidence. The authorized origin officer confirms dispatch and handover. Record the linked driver as custodian where applicable. | UNASSIGNED | UNASSIGNED | Pilot authority approved | Before M3 for remaining custody details | No | Include assignment-scoped driver evidence. Drivers have no independent custody confirmation authority. |
| D04. Mandatory weight | Optional unless a mandatory step is approved. | UNASSIGNED | UNASSIGNED | Quality and operations | M0 for pilot gate. Before M5 or earlier dependent work for rules. | Yes, for pilot gate decision | Optional capture proposed. Defer mandatory gates unless approved. |
| D05. GPS | Use authorized site and scan time. | UNASSIGNED | UNASSIGNED | Sponsor and privacy | Record pilot deferral at M0. Resolve before any capture or GPS prerequisite. | No, with explicit deferral | Defer GPS. |
| D06. Shipment-free moves | Use lightweight shipments. Reserve adjustments for corrections. | UNASSIGNED | UNASSIGNED | Operations | Before M3 | No | Include shipment-backed moves. Defer shipment-free routine moves. |
| D07. Returns | Reuse dispatch and receipt with return purpose and optional outbound reference. | UNASSIGNED | UNASSIGNED | Operations | Before M3 | No | Include shipment-backed returns. |
| D08. Damaged crates | Accept authorized physical receipt with hold. Inspect before release. | UNASSIGNED | UNASSIGNED | Quality and operations | Before M3 | No | Include damage receipt and hold. |
| D09. Offline custody | Capture and review offline. Confirm online. Recover interrupted attempts by original ID. | UNASSIGNED | UNASSIGNED | Operations and platform | M0 feasibility. Before M3 for confirmation policy and M4 for replay. | Yes, for feasibility | Include offline capture. Defer offline custody confirmation. |
| D10. Missing and disputed crates | Assign a case owner and keep custody and assignment until receipt or approved disposition. | UNASSIGNED | UNASSIGNED | Operations and audit | Before M3 | No | Include investigation and escalation. Defer write-off unless required for pilot. |
| D11. Pilot operating limits | Walk actual sites, confirm device and connectivity assumptions, then measure load and outage limits. | UNASSIGNED | UNASSIGNED | Platform, operations and privacy | M0 for feasibility. Before affected deployment or offline work for controls. | Yes, for feasibility | Include proposed validated corridor and devices. Defer unvalidated device/site modes. |
| D12. Label and printer fit | Trial durable labels and actual printers with pilot phones. | UNASSIGNED | UNASSIGNED | Warehouse leads | Before M2 label sign-off | No | Include print and reprint with validated stock. |
| D13. Shipment participants | Approved pilot sign-off. An authorized origin planner/operator prepares the shipment. One dispatch-authorized origin officer verifies and confirms. A receipt-authorized destination officer confirms receipt. Confirmations are authenticated and auditable. | UNASSIGNED | UNASSIGNED | Pilot sign-off approved | Before M3 for remaining participant rules | No | A second verifier is optional in the pilot. |
| D14. Access composition and delegation | M1 grant, delegation and revocation rules approved under G1.2 and G1.3. Module-specific resource access remains pending. | UNASSIGNED | UNASSIGNED | M1 foundation approved. Security and operations for resource rules. | Before each resource module for its access rules. | M1 policy approval recorded | Include the approved scoped access foundation. |
| D15. Manifest and command contract | Freeze reviewed manifests, use explicit versions and atomic location-bound idempotency. | UNASSIGNED | UNASSIGNED | Engineering and operations | Before M2 for observation identity and M3 for custody. | No | Include safe retries and version conflicts. |
| D16. Exception procedures | Approved pilot driver changes and disputes. Update and re-verify the draft before dispatch. After dispatch, record substitutions and disputes as cases with reasons and supporting evidence. Change custody only through a separate authorized, audited action. | UNASSIGNED | UNASSIGNED | Driver handover portion approved. Warehouse leads, operations and audit for remaining procedures. | Before M2 for commissioning and label exceptions. Before M3 for remaining logistics. | No | Driver change and dispute rules approved. Other exception scope remains pending. |
| D17. Offline and delayed observations | Bind device state to actor and scope. Distinguish capture from server acceptance. | UNASSIGNED | UNASSIGNED | Platform, operations and privacy | Before M2 for timing semantics and M4 for full offline contract. | No | Include approved individual device modes. Defer shared-device offline storage unless approved. |

### Decision and evidence log

| Disposition | Recorded decisions |
| --- | --- |
| Approved | G1.1 single-company model approved and FarmMate confirmed. G1.2 approved. G1.3 approved with safeguards. On 2026-12-03 the user approved pilot D03 driver authority, D13 sign-off and D16 driver changes and disputes. |
| Rejected | None recorded. |
| Modified | G1.1 added explicit participant eligibility and second-company safeguards. G1.3 specified delegation limits, self-grant prevention, auditing, revocation and oversight. |
| Pending | G1.1 actual roster approver: PENDING FORMAL CONFIRMATION. The illustrative placeholder does not satisfy this requirement. D02, D04–D12, D15 and D17 remain pending, as do details outside the approved portions of D03, D13 and D16, module-specific D14 rules, field evidence, owner assignments and M1 authorization. |
| Deferred | None explicitly approved. Proposed deferrals appear in the pilot scope column. |

For each response, record the item ID, approved, rejected, modified, pending or deferred disposition, final wording, rationale, approver, date, evidence reference and affected specifications. A modified recommendation needs an explicit decision on its new wording. Keep rejected recommendations in the history and track the replacement or remaining blocker.

## Operational decision workshop

The [operational workflow review](OPERATIONAL_WORKFLOW_REVIEW.md) supplies proposals for this workshop. Discuss one group at a time. Gate 1 remains open on formal authority, and reviewing proposed policies does not begin Gate 2, close any gate or authorize M1. For each pending row, respond **Approve**, **Reject** or **Modify**. Record changes and rationale in the decision log using the existing ID. Where a decision spans several groups, record which part was answered.

### Group 1 — Driver authority, dispatch confirmation and handover

| ID | Question and why it matters | Recommended default | If FarmMate chooses differently | Blocks M1? |
| --- | --- | --- | --- | --- |
| D03 | Who may record evidence or confirm the handover? | **APPROVED FOR PILOT.** Drivers may scan crates on assigned shipments, report missing, damaged or unexpected crates, and acknowledge pickup as evidence. Only the authorized origin officer confirms dispatch and handover. Record the linked driver as custodian where applicable. | Any remaining unlinked-driver custody details are outside this approval. | No direct M1 block. |
| D13 | Who prepares the shipment, verifies the load and confirms dispatch or receipt? | **APPROVED FOR PILOT.** An authorized origin planner or operator prepares the shipment. One dispatch-authorized origin officer verifies and confirms. One receipt-authorized destination officer confirms receipt. A second verifier is optional. All confirmations are authenticated and auditable. | Other participant and scope rules remain at their existing milestone gates. | No direct M1 block. |
| D16, driver handover portion | How do staff handle a driver change or disputed handoff? | **APPROVED FOR PILOT.** Before dispatch, update and re-verify the draft. After dispatch, record substitutions and disputes as cases with reasons and supporting evidence. A separate authorized and audited action is required for any custody change. | This approval covers driver changes and disputes. Other exception procedures remain pending. | No direct M1 block. |

### Group 2 — Receiving, exceptions and returns

| ID | Question and why it matters | Recommended default | If FarmMate chooses differently | Blocks M1? |
| --- | --- | --- | --- | --- |
| D06 | Are routine site-to-site moves permitted without shipments? They still require custody accountability. | **PENDING USER DECISION.** Use lightweight shipments and reserve adjustments for corrections. | Standalone moves require a new authorization and movement flow. | No. Before M3. |
| D07 | Should returns follow outbound receipt and dispatch? Staff need a path for mixed or unlinked returns. | **PENDING USER DECISION.** Reuse the same flow with a return purpose and optional approved outbound link. | Mandatory linkage or different destinations adds lookup and exception rules. | No. Before M3 returns. |
| D08 | Can a damaged crate be physically received and who can hold or release it? The site must distinguish receipt from fitness. | **PENDING USER DECISION.** Confirm authorized physical receipt with hold; release only after a documented authorized inspection. | Refusal requires physical routing, responsibility and a preserved unreceived state. Immediate reuse changes eligibility and risk. | No. Before M3. |
| D10 | Who investigates and closes missing/disputed cases, and can a final loss release the assignment? Unresolved items stay assigned. | **PENDING USER DECISION.** Assign a destination case owner and escalate. Use an open-case-only pilot for unresolved losses until formal loss/recovery authority is approved. | Loss write-off needs disposition, evidence, authorized confirmation and recovered-crate rules. | No. Before M3. |
| D16, remaining portion | Who handles incorrect assignments, unexpected crates, failed delivery and corrections? Physical stock and system records may disagree. | **PENDING USER DECISION.** Document temporary handling, escalation and scoped, audited corrections. Defer routine rerouting and direct reversal. | Allowing routine diversion or reversal changes shipment and custody states and sign-off. | No. Resolve relevant M2 commissioning and M3 logistics portions first. |

### Group 3 — Weighing, device context and connectivity

| ID | Question and why it matters | Recommended default | If FarmMate chooses differently | Blocks M1? |
| --- | --- | --- | --- | --- |
| D04 | Must a weight be recorded before dispatch, receipt, both or neither? Weighing can affect staffing, equipment and throughput. | **PENDING USER DECISION.** Optional unless a purpose-specific gate is approved with equipment and an outage fallback. | A required step changes command validation and physical workflow. | Yes, for M0 pilot feasibility. |
| D09 | Can departure or physical intake proceed while system confirmation is unavailable? The app cannot equate local work with custody. | **PENDING USER DECISION.** Capture and review offline, confirm online, and recover the same command when the response is lost. Validate the physical procedure along the proposed route. | Authorizing offline custody requires a different evidence and conflict model. | Yes, for Gate 2 feasibility. |
| D11 | Which sites, devices, browsers, outage limits and physical procedures participate? Feasibility depends on actual working conditions. | **PENDING USER DECISION.** Validate a representative corridor and device/browser set before committing to it. | Shared or unsupported devices and longer outages need different controls or a narrower pilot. | Yes, for Gate 2 feasibility. |
| D02 | Does registration use a standard or individual tare? Weight quality depends on the value recorded. | **PENDING USER DECISION.** Use a type default and an approved audited individual override. | Individual measurements require scales and more setup time; type-only tare requires a rule for exceptions. | No. Before M2 and dependent weight rules. |
| D17 | How long may a device retain data, and what should a late observation show? Delayed uploads may differ from the latest physical sighting. | **PENDING USER DECISION.** Bind cached access to verified scope, show capture and acceptance times, and document the replay allowlist. | Wider caches or shared-device capture require explicit access and retention controls. | No. Before observation semantics and M4 offline work. |

### Group 4 — Remaining scope, records and command evidence

| ID | Question and why it matters | Recommended default | If FarmMate chooses differently | Blocks M1? |
| --- | --- | --- | --- | --- |
| D14, module rules | What records can drivers and auditors see after scope changes, and may auditors export? Permission boundaries apply to reports and downloads. | **PENDING USER DECISION.** Assignment-limited driver reads and scoped auditor reads; separate export grant with reauthorization and audit. The approved M1 access foundation stands. | Broad histories or exports require a specific visibility policy, masking and access checks. | No for module decisions. |
| D15 | How should overlapping confirmation attempts and expired responses be handled? A second accepted movement would corrupt custody. | **PENDING USER DECISION.** Use stable reviewed versions and atomic outcomes, with same-key recovery and targeted conflict review. | Different batch semantics would change which items can commit and how operators correct errors. | No. Before relevant M2/M3 contracts. |
| D05 | Is GPS needed as evidence? It changes privacy and field behavior. | **PENDING USER DECISION.** Defer GPS and use authorized site and recorded observation times. | GPS requires explicit purpose, support and retention rules before implementation. | No with recorded deferral. |
| D12 | Which printer and label work at the pilot sites? Label failure interrupts all scan-based work. | **PENDING USER DECISION.** Test actual label stock, printers and phones before bulk labeling. | Alternate formats and equipment change print setup, scan reliability and replacement work. | No. Before M2 label sign-off. |

**Separate outstanding authorization item:** D01 company identity is already confirmed as FarmMate. Record the actual roster approver when FarmMate supplies formal confirmation. The illustrative account is demonstration data. D01 remains a Gate 1 and M1 blocker.

## Gate 4 — Source updates and development authorization

Apply decisions to source documents after explicit approval. Record the approved wording, rationale, owner and gate in the register. Keep later decisions pending and reflected as such in each affected specification.

| Area | Source documents to reconcile | Consistency check |
| --- | --- | --- |
| Pilot scope and architecture | [PRD](PRD.md), [Architecture](ARCHITECTURE.md), [Infrastructure](INFRASTRUCTURE.md) | Tenant boundary, pilot locations and excluded capabilities agree. |
| Data, authentication and authorization | [Database](DATABASE.md), [API](API_SPEC.md), [User roles](USER_ROLES.md), [Security](SECURITY.md) | Membership, grant composition, hierarchy, revocation, administrative delegation and scoped results agree. |
| Dispatch, receiving and offline | [Business rules](BUSINESS_RULES.md), [State machines](STATE_MACHINES.md), [Offline sync](OFFLINE_SYNC.md), [UI/UX](UI_UX_SPEC.md), [Design system](DESIGN_SYSTEM.md) | Weight, physical outage procedure, accepted custody, user feedback, recovery and replay semantics agree. |
| Acceptance, risks and delivery | [Testing](TESTING.md), [Architecture audit](ARCHITECTURE_AUDIT.md), [Roadmap](ROADMAP.md), [Decisions](DECISIONS.md), [Implementation status](IMPLEMENTATION_STATUS.md) | Evidence and tests cover approved scope. Gates and deferrals are consistent. Stage is M0 while development authorization is pending. |

### Final M1 authorization checklist

- [ ] Gate 1 sponsor/security approval records organization, participant eligibility, scope, delegation and revocation.
- [ ] Gate 2 route walk-through and recorded decisions establish weight, outage feasibility, site and device coverage.
- [ ] Gate 3 assigns owners and records which decisions must close at M0 and at each later milestone. Deferrals have explicit accepted scope.
- [ ] Approved decisions have rationale and traceable edits. A consistency pass verifies all affected sources.
- [ ] Create `M1_DEVELOPMENT_AUTHORIZATION.md` with the agreed M1 scope, evidence, remaining milestone conditions and an explicit authorization section awaiting the user's approval.
- [ ] The user explicitly authorizes M1. Record the approved scope, approver and date. Remain at M0 until that authorization.
