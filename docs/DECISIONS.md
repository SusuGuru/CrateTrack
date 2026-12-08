# Decision register

**Confirmed requirements** come from the supplied blueprint. They include permanent QR identities, organization association, per-crate configurable tare, arbitrary location hierarchy, explicit movement confirmation, append-only history, backend permission checks and clear offline states.

**Recommendations** below describe proposed operating and architectural defaults. Approve, amend or defer each item during review. **Working assumptions** only guide planning and sizing until validated.

| ID | Open question | Recommended default | Decision owner and gate |
| --- | --- | --- | --- |
| D01 | One company or independent organizations? | FarmMate is confirmed as the single pilot company. Each participant needs an individual account. Drivers, auditors, contractors and temporary staff require explicit approval before access. A second independent company requires an approved data-sharing and crate-ownership model. | Before M1. Illustrative roster approver supplied. Actual roster approver: PENDING FORMAL CONFIRMATION. |
| D02 | Standardized or individually measured tare? | Seed from the crate type and store a per-crate value. Permit an authorized measured override with audit history. | Operations and quality, before M2 |
| D03 | Can drivers independently confirm handovers? | Pilot driver authority approved. Drivers may scan crates assigned to their shipments, report missing, damaged or unexpected crates and acknowledge pickup as evidence. An authorized origin officer confirms dispatch and handover. Record the linked driver as custodian where applicable. Drivers have no independent custody confirmation authority. | Driver authority approved. Confirm any remaining unlinked-driver custody details before M3. |
| D04 | Is produce weight mandatory, and at which operational step? | Optional at launch, with a later purpose-based requirement if approved. Choose units, rounding and maximum weights with quality staff. | Quality and operations. Confirm during M0 whether the pilot needs a mandatory dispatch or receipt gate. Resolve detailed weighing rules before M5 or the first dependent workflow. |
| D05 | Is GPS capture required? | Defer GPS. Use authorized location and timestamps for scan context. | Sponsor and privacy, before adding location capture |
| D06 | May crates move without a formal shipment? | Use a lightweight shipment for every operational inter-location movement. Reserve audited adjustments for corrections. | Operations, before M3 |
| D07 | Do returns follow outbound rules? | Use the same state machine with a return purpose and optional link to the originating shipment. Configure reverse routes as normal locations. | Operations, before M3 |
| D08 | Can damaged crates remain operational? | Hold damaged crates until an authorized inspection releases them. Receiving may record physical custody and a hold in the same transaction. | Quality and operations, before M3 |
| D09 | Can dispatch or receiving be confirmed offline, and what can physically proceed during an outage? | Allow local drafts, scans and review. Require both confirmations online and recover any interrupted online attempt under its original command ID. Validate whether staff can operate under this policy before committing to a pilot. | Operations and platform. Test feasibility at M0, settle command policy before M3 and replay rules before M4. |
| D10 | Who owns investigation, escalation, closure and recovery for missing or disputed crates? | Require reconciliation permission at the affected destination, with escalation for disputed cases. Keep an open in-transit loss assigned and block reconciliation. Approve either an open-case-only pilot or an explicit loss disposition with authority and recovery rules. | Operations and audit, before M3 |
| D11 | What are the operational limits and policies? | Measure manifest size, scan rates, concurrent devices and outage lengths in pilot. Agree retention, offline authorization window, supported phones, RPO/RTO, hosting region and shared-device policy. | Platform, operations and privacy. Validate route connectivity and device assumptions at M0. Set applicable controls before affected work and validate targets in pilot. |
| D12 | Which label formats and printers work in the field? | Pilot durable labels and test real crates for moisture, dirt, glare and print wear. Set required dimensions after printer and handset trials. | Warehouse leads, before M2 sign-off |
| D13 | Which parties and scopes may create and receive shipments? | Pilot sign-off approved. An authorized origin planner or operator prepares the shipment. One dispatch-authorized origin officer verifies and confirms dispatch. A receipt-authorized destination officer confirms receipt. A second verifier is optional in the initial pilot. All confirmations must be authenticated and auditable. | Sign-off approved. Other shipment participant and scope details remain subject to their existing M3 gate. |
| D14 | How are permissions composed, delegated and applied to history and worker output? | M1 role, location grant, delegation and revocation rules approved under G1.2 and G1.3. Module-specific rules for alternate receivers, driver reads, historical records and downstream output remain open. | M1 foundation approved. Review resource rules with security and operations before each dependent module. |
| D15 | What are the exact manifest, version, transaction and replay contracts? | Specify frozen manifest data, explicit reviewed versions, consistent lock order, atomic receipt and dispatch writes, and deduplication identity bound to action and location. Define terminal and retryable outcomes and same-key recovery after lost responses. | Engineering and operations. Observation identity before M2, then command contracts before M3. |
| D16 | Who handles commissioning discrepancies, unexpected stock, label problems, refusal, diversion, driver changes and corrections? | Driver changes and disputes approved for the pilot. Update and re-verify the draft before dispatch. After dispatch, record substitutions and disputes as cases with reasons and supporting evidence. Custody changes require a separate authorized, audited action. Other exception procedures remain pending. | Driver handover portion approved. Warehouse leads, operations and audit to resolve remaining M2 commissioning and M3 recovery procedures. |
| D17 | How do devices recover pending work and interpret delayed observations? | Preserve capture and server acceptance time, agree the display ordering, and bind replay and cache access to verified actor and scope. Define allowlisted events, server linking, queue migration, sign-out and device storage behavior. | Platform, operations and privacy. Observation timestamp semantics before M2, full offline contract before M4. |

## Final review follow-up

The [final blueprint review](FINAL_BLUEPRINT_REVIEW.md) records the original recommendations and their implications. The [pilot readiness plan](PILOT_READINESS.md) tracks subsequent decisions and gate status. Approved changes and their rationale belong in the affected specifications before implementation.

The [operational workflow review](OPERATIONAL_WORKFLOW_REVIEW.md) describes the proposals considered in the workshop. The recorded pilot approvals cover D03 driver authority, D13 dispatch and receipt sign-off, and the driver substitution and dispute portion of D16. Other operational details, including module-specific D14 reads and exports, remain **PENDING USER DECISION**. Approved Gate 1 decisions remain in effect.

## Pilot operational approvals recorded on 2026-12-03

The user approved the D03 driver authority, D13 sign-off and D16 driver change and dispute rules recorded above. Pickup acknowledgment is evidence. Only an authenticated, authorized confirmation or separate authorized and audited custody action can change custody. The approvals apply to the initial pilot and leave the remaining decision scopes and project authorization gates open.

## Gate 1 decisions recorded on 2026-12-03

- **G1.1 / D01 — Modified and approved with roster authority pending.** FarmMate is confirmed as the pilot company. Every participant has an individual account. Drivers, auditors, contractors and temporary staff need explicit approval before receiving access. A second independent company may access the pilot only after approval of a data-sharing and crate-ownership model. This bounds who participates and who controls custody data. **Actual participant roster approver: PENDING FORMAL CONFIRMATION.**
- **G1.2 / D14 — Approved.** One account may hold multiple roles. Assign each role explicitly and bind it to its approved location scope. Access to subordinate locations is explicit and company-wide access needs explicit authorization. Staff working at several sites receive access only to approved sites. The backend enforces these permissions independently of frontend controls. Audit all role and location grant changes. This lets staff work across approved sites without carrying permissions between them.
- **G1.3 / D14 — Modified and approved with safeguards.** The designated company administrator manages the pilot access structure and retains oversight. Site managers may receive limited grant and revocation authority within explicitly assigned locations. Delegated authority cannot exceed the delegator's permissions. Block self-grants of additional privileges. Audit grants, revocations, delegation changes and membership deactivation. Review and remove obsolete role and location grants when duties change. When a person leaves, deactivate their membership and promptly invalidate active sessions. This allows site-level administration within company-approved limits.

### G1.1 demonstration data

| Field | Illustrative value |
| --- | --- |
| Participant roster approver | FarmMate Pilot Administrator |
| Role | Company Administrator |
| Account name | `farmmate.admin@example.test` |
| Status | DEMO / NOT A REAL ACCOUNT |
| Authority status | ILLUSTRATIVE ONLY — NOT FORMALLY APPROVED |

Keep demonstration identities separate from pilot and production authorization. Use clearly fictional participant names and test accounts for sample rosters. Exclude real email addresses and personal information. The placeholder represents no actual FarmMate employee and grants no authority.

Gate 1 remains open until the actual roster approver is formally confirmed. Gate 2 has not started. As recorded below, the later local development authorization does not close either gate.

## Local implementation authorization recorded on 2026-12-04

The user explicitly authorized building and testing CrateTrack locally with fictional data. Preserve the approved pilot rules for driver evidence, authenticated origin and destination confirmations and audited driver changes. Where FarmMate policy is still open, use narrow reversible local defaults and record the limitation. This authorization does not permit production deployment, live FarmMate data, operational use or closure of pilot readiness gates. [Implementation status](IMPLEMENTATION_STATUS.md)

## Farmer-custody scope authorized on 2026-12-04

The user authorized a dedicated Field Supervisor role, named farmers without accounts, scan-backed issuance and partial returns, farmer-scoped balances and exceptions, and the reuse of site shipments for both shop transport legs. This extends the local build. Existing pilot approvals and deployment restrictions still apply.

Local defaults keep recorded disputes as evidence without changing custody and hold received filled crates in awaiting review. FarmMate has yet to approve stock inspection rules, reviewer delegation, exception disposition or supervisor reassignment. The optional stock-review switch is for fictional-data validation and is off in the normal local launcher environment.

## Working assumptions

- Locations, staff assignments and fleet records can be seeded per organization before pilot. Initial cross-tenant reads and writes are out of scope.
- A user can select among server-authorized locations. Membership and grants are resolved on each request.
- Warehouse staff can operate a printer and attach labels during registration. A representative low-end Android device will be available for testing.

The recommended architecture uses a modular monolith, PostgreSQL transactions, an organization-scoped schema and a server-authoritative custody projection. [Architecture](ARCHITECTURE.md)
