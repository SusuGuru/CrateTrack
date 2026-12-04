# CrateTrack user journeys

Screen IDs refer to the [screen inventory](SCREEN_INVENTORY.md). A role below describes the intended actor. Each action still requires a server-authorized capability and scope. Offline behavior is conditional on the approved device, context and replay rules. The [decision register](DECISIONS.md) governs unresolved policy.

### J01 — Sign in

- **Entry, role and screens:** App launch or a record link. Approved participant. S01 → S02 → M01 or D01; S03 if scope is unavailable.
- **Actions, inputs and validation:** Enter credentials, complete the approved sign-in flow, select eligible site if needed and continue. Validate active membership and session server-side. Use the recovery action when permitted.
- **Outcomes and offline:** Land at the permitted task with current site visible. Invalid credentials use a generic error. Expired or revoked access prompts sign-in or a safe exit. First sign-in requires connectivity. An initialized device may reopen authorized local context only within policy.

### J02 — Register a crate

- **Entry, role and screens:** Home or inventory create action. Scoped registry operator. M03 or D03 → S04; optional D04.
- **Actions, inputs and validation:** Select type and initial approved site, provide the required human code, initial condition and tare as applicable. Use the approved initial custody rule and type/tare defaults. Check uniqueness, permission, data range and any batch row errors server-side.
- **Outcomes and offline:** Show the committed crate identity and label action. Keep input for a duplicate code or invalid field and provide a permitted lookup where possible. Create a permanent identity online. Offline registration is awaiting policy and replay approval.

### J03 — Generate and print a QR label

- **Entry, role and screens:** Crate profile or selected inventory rows. Label-authorized registry operator. S04 or D02 → D04.
- **Actions, inputs and validation:** Select existing crate records, approved print format and quantity. Request a PDF, download it and print. For reprint, collect reason. Validate crate scope, identity and job/download authorization.
- **Outcomes and offline:** Job progresses to ready with the human crate code and original QR identity. Failed or expired jobs offer recovery. Printing an already authorized downloaded PDF may be possible locally. Generation and protected downloads require connectivity and appropriate access.

### J04 — Scan an existing crate

- **Entry, role and screens:** Scan tab, Home or shipment workflow. Scoped field user; driver within approved assignment only. M01, M05 or S05 → M02 → S04 or the relevant review.
- **Actions, inputs and validation:** Scan QR or enter crate code. Check constrained format, scope and existing identity. In a batch, retain one distinct crate entry and identify repeated or unreadable scans. Capture approved location and observation context.
- **Outcomes and offline:** Show a recognized crate, scan result or generic unable-to-resolve state. Cached details carry freshness. Uncached input may be captured as unverified if policy permits. A scan creates no custody change.

### J05 — View crate details

- **Entry, role and screens:** Scan result, authorized search or shipment item. Scoped field user, analyst or auditor. M02, D02 or S05 → S04.
- **Actions, inputs and validation:** Open crate and inspect condition, tare, confirmed location, custodian, active shipment, observation and permitted actions. Resolve current scope for all linked records.
- **Outcomes and offline:** Show current server data or visibly stale permitted snapshot. For an inaccessible record use S03. Cached details may be read only within approved freshness and authorization boundaries.

### J06 — Create a shipment

- **Entry, role and screens:** Dispatch, Transfer or Return shortcut or shipment list. Scoped shipment planner. M01 or M04 → M05; desktop D05 → D06; saved draft opens S05.
- **Actions, inputs and validation:** Use active origin, select permitted destination, receiver, driver, vehicle, purpose and arrival time. Add scanned crate candidates where appropriate. Validate parties, scope and required fields. Returns use the shared draft flow with the approved return linkage if applicable.
- **Outcomes and offline:** Show editable draft with no crate reservation. Invalid route or stale options retain entries and highlight what changed. Local draft capture stays local until permitted save/review. Shipment-free moves and return procedures depend on decisions D06 and D07.

### J07 — Dispatch crates

- **Entry, role and screens:** Draft at an authorized origin. Dispatch-authorized operator. S05 or M05 → M02 → M06 → S07.
- **Actions, inputs and validation:** Scan, review distinct eligible items and exclusions, and capture approved weights. One dispatch-authorized origin officer verifies and confirms the reviewed version with a stable command ID. Server checks current origin, permissions, eligibility, manifest versions and no active assignment. Driver acknowledgment is evidence. For a change before dispatch, update and re-verify the draft. After dispatch, open a case and route any custody change to a separate authorized and audited action.
- **Outcomes and offline:** Accepted result shows dispatch and active assignments, with last confirmed origin and in-transit status. Stale or invalid input returns to review. Under proposed D09, offline work is capture/review only. Lost response remains unknown and recovers under the same command ID.

### J08 — Receive crates

- **Entry, role and screens:** Incoming shipment at granted destination. Receipt-authorized operator. M04 → S05 → M02 → M07 → S07.
- **Actions, inputs and validation:** Compare scans to expected manifest; separate duplicate, already received, damaged, unexpected and missing. Select expected crates in this batch, record weight or approved condition flags if applicable and confirm. Server validates current versions, destination and receipt uniqueness.
- **Outcomes and offline:** Only confirmed crates receive custody and lose active assignment. Unexpected scans open or link an exception without modifying the manifest. Stale or already received items provide review feedback. Offline preparation needs a permitted cached manifest; authoritative receipt waits under proposed D09.

### J09 — Reconcile a partial delivery

- **Entry, role and screens:** Partially received shipment. Scoped receiving operator for another batch; reconciliation-authorized actor for closure. S05 or D07 → M07, S06 and S07 as relevant.
- **Actions, inputs and validation:** Inspect accepted batches and outstanding items. Receive later arrivals through J08. Investigate exceptions, provide the approved evidence and request closure only when all items are accounted for and blocking cases resolved.
- **Outcomes and offline:** Display updated counts or reconciled state from the server. Unreceived items keep their prior custody and active assignment. Explain what prevents closure and offer the case route. Offline users may review cached status but cannot imply reconciliation. Loss and disposition rules remain pending under D10 and D16.

### J10 — Report missing or damaged crates

- **Entry, role and screens:** Receipt review, shipment, crate or incident context. Incident-authorized employee or assigned driver where granted. M07, S05 or S04 → M08 → S06; management D13 → S06.
- **Actions, inputs and validation:** Pick applicable type, link known crate or manifest item, provide location, time and reason/evidence as policy requires. Check access and existing case linkage. Handle unidentified or unexpected input without disclosing protected data.
- **Outcomes and offline:** Show the case or existing case link. Reporting alone changes neither custody nor condition hold. Invalid evidence gets a reason and retry. Offline observations and notes may be captured locally where approved. Case and attachment acceptance require validation; disposition and physical handling depend on D08, D10 and D16.

### J11 — Record crate weights

- **Entry, role and screens:** Crate or shipment review. Weight-authorized operator. S04, M06 or M07 → S08; desktop D12 → S08.
- **Actions, inputs and validation:** Enter gross weight and approved unit, inspect tare snapshot, net preview and context. Validate exact value, allowable range, gross versus tare and policy stage server-side. The server locks in the historical tare used.
- **Outcomes and offline:** Show accepted measurement and calculated net. Invalid or stale values return to review. A local note may be captured where approved, but an authoritative measurement and any required confirmation gate await server validation. D02 and D04 determine required fields and measurement stage.

### J12 — Review crate movement history

- **Entry, role and screens:** Crate profile or management history. Scoped operator, manager or auditor. S04 or D11 → S04, S05 or D15 as permitted.
- **Actions, inputs and validation:** Filter date/event type as supported. Inspect actor, registered times, from/to custody and linked shipment/receipt. Clearly distinguish observations, confirmed movements and audited corrections. Validate historical and linked-record scope.
- **Outcomes and offline:** Show chronologically ordered scoped records or explain no matches. Cached history is partial and labeled by freshness where permitted. Access change returns to a safe view. D14 and D17 govern historical visibility and delayed observations.

### J13 — Manage staff and permissions

- **Entry, role and screens:** Desktop Staff & access. Designated company administrator or explicitly delegated site manager. D09 → D10 → D15 when authorized.
- **Actions, inputs and validation:** Select membership, role and approved scope, inspect the effective change and confirm grant, revocation or deactivation. Apply subordinate and organization-wide scope only when explicit. Block self-grants, scope escalation and delegation beyond own authority. Review obsolete grants when duties change.
- **Outcomes and offline:** Show the accepted scope and audit entry. Promptly invalidate sessions on deactivation. Explain denial or scope conflict without revealing other staff data. All access mutations are online and audited.

### J14 — Review reports

- **Entry, role and screens:** Overview queue link or Reports. Authorized manager or auditor with separate export permission where required. D01 or D14 → filtered D14 → permitted source record.
- **Actions, inputs and validation:** Select report, date range and permitted sites. Inspect metric definitions, timestamps and drill-down. If authorized, request an export and later download. Validate data scopes and resource eligibility on request and download.
- **Outcomes and offline:** Show actual scoped totals or an explicit unavailable/empty state. Failed or expired exports explain retry. Protected report generation and downloads require connectivity; no stale aggregate may be presented as current operational data.
