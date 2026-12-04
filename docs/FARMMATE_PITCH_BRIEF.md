# Introducing CrateTrack to FarmMate

**Proposal for a controlled pilot. CrateTrack is at M0, approved with conditions. M1 development has not been authorized.**

## The operating problem

Reusable crates move between locations and people. When crate identifiers, dispatch lists and receiving counts are kept in separate records, staff can spend time matching entries before they can answer basic questions. Which crates went out? Which arrived? Who last confirmed custody? What needs follow-up? A count alone cannot identify the four crates that were missing from a delivery or show the last confirmed handover for each one.

This is the problem the proposal addresses. FarmMate's current process, crate volumes, site count, staffing, losses and cost baseline require confirmation.

## How the proposal works

Each registered crate receives a permanent identity and a QR label. Staff use a phone camera to scan that identity. When a label wears out, an authorized reprint uses the same identity so the crate retains its history.

- **Mobile PWA.** Warehouse and farm teams scan, verify and confirm shipments and receipts in the browser. Drivers can scan assigned crates, report discrepancies and acknowledge pickup as evidence.
- **Desktop management.** Authorized managers can find a crate, review shipment progress, see outstanding items, manage access and inspect reports and audit records.
- **Shared backend.** One service verifies access, crate eligibility and shipment versions. It records each accepted custody change and its responsible actor so both interfaces show the same verified records.

The approved origin officer verifies and confirms dispatch. A driver acknowledgment adds evidence. The authorized destination officer confirms the crates physically received. If a shipment of 100 crates yields 96 confirmed receipts, the remaining four stay assigned to the shipment under their last confirmed custody. Unexpected crates enter an exception workflow. Repeated scans do not inflate the count. [Illustrative walkthrough](FARMMATE_PRODUCT_DEMO_SCRIPT.md)

## Expected value and pilot evidence

| Proposed benefit | Evidence to collect |
| --- | --- |
| Less re-entry and quicker identification | Observe how staff locate, scan and look up crates. Compare steps and time with FarmMate's confirmed baseline. |
| Clearer handover accountability | Check that a sample of accepted dispatches and receipts is traceable to the correct actor, time and crate. |
| Faster visibility into discrepancies | Compare when outstanding, unexpected and damaged crates become actionable and who can see them. |
| Better inventory confidence | Compare scoped records with a physical count and review exceptions and delayed uploads. |

These are hypotheses for the pilot. No measured FarmMate results or savings are available from the project.

## Pilot proposal

Start with one FarmMate dispatch-to-receipt route and a representative set of labeled crates, subject to FarmMate's selection. Confirm a formal roster approver, field operators, candidate sites, device/browser availability, label printing, connectivity and the current manual process. Walk through an outage and decide what staff may physically do while confirmation is unavailable. Agree the weight and exception handling rules relevant to the route. Define success measures and collect a baseline before setting targets.

The requested next step is FarmMate's agreement to name the responsible pilot contacts and validate that route. Development authorization follows separately after the M0 gates are satisfied. [Pilot readiness](PILOT_READINESS.md) · [Proposed roadmap](ROADMAP.md)
