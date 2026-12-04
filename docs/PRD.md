# Product requirements

CrateTrack gives staff and managers an accountable view of reusable crates moving through configurable agricultural logistics networks. Field users choose a task, scan continuously, review, and confirm. A crate’s operational summary answers where it was last confirmed, where it was last observed, who holds custody, and whether a shipment is active.

**Confirmed** means specified in the supplied blueprint. Company approval of proposed operating policies is tracked in [Decisions](DECISIONS.md). Milestone scope is a recommendation.

## Users and requirements

| Area | Capability | Proposed milestone |
| --- | --- | --- |
| Access | Authenticate staff, revoke sessions, manage organizations, memberships, roles and operational location grants. | M1 |
| Locations and fleet | Maintain arbitrary location hierarchies and manage driver profiles and vehicles. Show available authorized choices when preparing a shipment. | M1–M2 |
| Asset registry | Register crates individually or by validated import, maintain crate types and tare, search inventory, issue and reprint permanent QR labels. | M2 |
| Movement | Prepare shipments once, select staff and vehicle, scan manifests, confirm dispatch, receive in batches, reconcile discrepancies, and support distribution, transfers and returns. | M3 |
| Traceability | Retrieve crate identity, condition, location, custody, shipment, scan observations, confirmed movements and corrections with timestamps and actors. | M2–M3 |
| Offline fieldwork | Install where supported, reopen a cached operational shell, capture and review scans locally, show sync states, retry and handle conflicts. | M4 |
| Weight and incidents | Capture gross and historical tare, calculate net, manage damage and incident evidence. Receipt exceptions are included with receiving. | M3, M5 |
| Management | Oversee shipments and inventory, administer users and organizations, review audit logs, send notifications, provide dashboards, exports and system administration. | M1–M5 |

## Acceptance criteria

- A worker can open the mobile PWA, select an activity, scan repeatedly, review eligible crates or discrepancies, and confirm once. Manual input is available if camera access fails.
- A shipment retains origin, destination, sender, intended receiver, driver, vehicle, purpose, expected arrival, dispatch time, receipt timestamps, manifest and reconciliation.
- A partially received shipment shows which crates changed custody, which remain outstanding and which scans require investigation. It can be reopened for another receipt batch while unresolved.
- A copied or reprinted label resolves to the same registered crate. Cross-organization access is denied throughout search, scan, export, and sync.
- Losing connectivity or retrying a confirmation cannot produce duplicate movements or display unconfirmed local work as completed.
- An auditor can trace a shipment or crate back to actors, time, location, receipt and correction history within granted scope.
- Administrators can filter inventory by location, condition and status, inspect outstanding shipments, produce scoped exports and find audits by actor, resource and date.

GPS, independent driver handover confirmation, return policy and other operating choices are in [Decisions](DECISIONS.md). Baseline inventory reporting should cover confirmed balances, in-transit counts, outstanding receipt exceptions and turnaround from dispatch to receipt. Agree definitions, latency, expected volume and retention with operators before setting performance commitments.
