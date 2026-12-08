# Business rules and workflows

Rules labeled **recommended** implement open operating decisions in the [register](DECISIONS.md). All workflows use server-confirmed identity, organization, grants, eligibility and entity versions.

## Identity and scanning

- Register each crate once with immutable identity and organization and a tenant-unique human code. Reprints reuse the same opaque QR token. A label carries no location, status, shipment, staff or weight data.
- A scan creates an observation at the authorized operational location. Confirmation is an explicit command that can create a movement. Repeated camera reads in the current scan session are suppressed, while receiving reconciles duplicates across sessions.
- Registration establishes confirmed location and assigns initial custody. Verified transfers of custody append an event with old and new values. Privileged corrections require a reason and linkage to the event or discrepancy being corrected.

## Dispatch

1. An authorized origin planner or operator prepares the shipment with the origin context, destination, receiver, driver, vehicle, purpose and expected arrival. The server derives the sender. Detailed participant eligibility remains subject to D13.
2. Scan crates into a draft. Show wrong location, unknown, already listed, held, retired and already assigned statuses. Review the distinct list and crate versions before confirmation.
3. One dispatch-authorized origin officer verifies and confirms dispatch and handover. A second verifier is optional in the pilot. Authenticate and audit each confirmation. Use a stable command ID and reviewed versions, lock shipment and crates in a stable order and recheck organization, location, eligibility, grant, assignment and manifest uniqueness.
4. Commit shipment dispatch, active manifest assignment, movement and audit together. Record the linked driver as custodian where applicable. Unlinked-driver custody details remain pending. Keep last confirmed location at the origin alongside intended destination and in-transit status. A rejected draft remains editable.

### Driver evidence and changes

Approved pilot drivers may scan crates assigned to their shipments, report missing, damaged or unexpected crates and acknowledge pickup as evidence. Driver actions confer no independent custody confirmation. Before dispatch, update and re-verify the draft for a driver change. After dispatch, record substitutions and disputes as cases with reasons and supporting evidence. Change accepted custody only through a separate authorized and audited action. [Decisions D03, D13 and D16](DECISIONS.md)

## Receiving and reconciliation

1. Open an incoming shipment at a granted destination. Compare scans to its expected manifest and classify expected, already received, duplicate, missing, unexpected and damaged.
2. A receipt-authorized destination officer reviews and confirms a distinct receipt batch. Authenticate and audit the confirmation. Record accepted expected crates at the destination under the receiving officer’s custody and release only their active assignments. Apply a hold for damage if the proposed policy is approved.
3. Record unexpected and disputed items as exceptions. An unexpected scan cannot add a crate to a manifest or move its custody. Escalate or resolve the exception with an actor, rationale and evidence. Use a separate authorized command if physical custody requires correction.
4. Leave unreceived crates under their existing custody and assignment. A subsequent batch may receive outstanding crates. Reconcile only when all manifest items have been accounted for and all blocking exceptions have documented resolutions. The recommended baseline keeps unresolved loss open pending a company-approved write-off workflow.

Recommended exception lifecycle is open, under review, then resolved. A missing case can link the subsequent receipt as evidence. An unexpected case can be resolved with a documented routing or identification decision. A damage case records inspection or disposition. A disputed case records who adjudicated it and the evidence used. Repeated reports should link to an existing open case for the same condition and item where identifiable. Case resolution alone changes neither custody nor active assignment.

## Transfer, distribution and return

Use the dispatch and receiving commands with purpose values `TRANSFER`, `DISTRIBUTION`, or `RETURN`. Choose a permitted destination at any supported hierarchy level. Transfer and distribution follow the same origin and destination validation. Return optionally references the outbound shipment and preserves its original records. Surface purpose and related shipment throughout review, exceptions, and inquiry.

### Farmer custody and filled stock

- A Field Supervisor uses their own account and an explicit location grant. Only the assigned supervisor may register or manage their farm roster and confirm its handovers. A farmer is a custody party without a login. The operating location, farmer and confirming supervisor remain separate data.
- A shop may designate a receiving supervisor for an empty-crate site shipment. The designated supervisor confirms receipt before those crates can be issued. Issue requires eligible empty crates in the supervisor's custody and accepted scans bound to that actor, farmer, location and action.
- A return requires accepted scans matching active allocations for the selected farmer. Only the selected eligible subset moves to the supervisor and becomes filled. Unaccepted crates remain allocated to the farmer. Cases record evidence independently of custody, and duplicate labels or command retries create no extra movement.
- The supervisor uses the site shipment flow for returned filled crates. The shop's confirmed receipt moves those crates to awaiting review. This is visible separately from empty inventory. Stock approval is disabled by default until FarmMate confirms its commercial or inspection policy.

## Weights, damage and adjustments

Compute net kilograms as gross minus tare. Store the tare used, actor and context at measurement time. Record a new correction linked to the prior measurement if a recorded value needs amendment. A later crate tare edit applies to future measurements. Damage updates condition through an inspection or receipt, and holds prevent dispatch until a permitted release. Corrections to confirmed custody use compensating events and require the current crate version, a reason and permission over affected locations. Corrections involving active assignments must preserve shipment consistency in the same transaction.
