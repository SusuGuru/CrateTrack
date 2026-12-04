# CrateTrack screen inventory

Screen IDs are design references. A screen can be a route, task step, drawer or review state. The mobile and desktop surfaces reuse the entities, capabilities and labels from the [UI/UX specification](UI_UX_SPEC.md). Journey relationships are documented in [User journeys](USER_JOURNEYS.md). “Scoped” means the server must grant both the action and applicable data context.

## Shared screens

| ID | Screen | Entry, purpose and state |
| --- | --- | --- |
| S01 | Sign in and recovery | Launch/deep link. Authenticate or recover access. Support expired session, generic rejection, pending and offline first-use states. |
| S02 | Account and site context | Account/menu or first eligible sign-in. Show membership, available sites, current scope, sign-out and local-work warning when applicable. |
| S03 | Access changed or record unavailable | Denied or stale deep link. Generic safe copy and return to entitled work. Hide protected details. |
| S04 | Crate profile and timeline | Scan, inventory or related record. Identity, confirmed and observed locations, custody, active shipment, condition, movements and authorized links. |
| S05 | Shipment record | Shipments or crate profile. Manifest, shipment context, dispatch record, receipt batches, outstanding items and authorized reconciliation entry. |
| S06 | Incident or discrepancy detail | Shipment or incidents list. Type, permitted evidence, status, history and approved resolution actions. |
| S07 | Confirmation outcome | Command review, result or Activity. In flight, confirmed, rejected, conflict or unknown outcome. Recover the same attempt when applicable. |
| S08 | Weight record | Crate, shipment review or weight list. Gross, tare snapshot, net, units, context and permitted correction link. |

## Mobile field screens

| ID | Screen | Entry, purpose and permission |
| --- | --- | --- |
| M01 | Home | Default after sign-in. Show active site, Scan crate, scoped shortcuts, incoming shipments, activity and status. |
| M02 | Scan and manual entry | Primary tab or workflow entry. Camera, permission recovery, distinct count and manual entry. Includes track, dispatch and receive contexts. |
| M03 | Crate registration | Home action or explicit create from lookup when authorized. Type, code, initial site, condition and approved tare field. Provide identity and next action after save. |
| M04 | Shipments | Bottom tab. Incoming, drafts and recent activity filtered to current scope. |
| M05 | Shipment draft | Home shortcut or Shipments. Select approved parties, route, purpose and expected time; manage draft manifest. |
| M06 | Dispatch review | From dispatch scan. Show eligible, excluded and duplicate results; include weight step when approved. |
| M07 | Receipt review and reconciliation | Incoming shipment scan or shipment record. Group expected, accepted, duplicate, missing, damaged and unexpected. Separate actions for batch receipt and final closure. |
| M08 | Report discrepancy | Receipt review, shipment or crate profile. Select permitted category, item and evidence; support generic unidentified crate handling. |
| M09 | Activity and sync queue | Bottom tab or connection banner. Local, pending, accepted, rejected and conflict entries with scope-aware recovery. |
| M10 | Conflict review | Queue or command result. Compare captured and current server context, preserve entries for review, and allow only appropriate retry or new review. |

## Desktop administration screens

| ID | Screen | Entry, purpose and permission |
| --- | --- | --- |
| D01 | Overview | Default management landing. Authorized operational counts and queues linked to filtered records. |
| D02 | Crate inventory | Inventory. Search, filters, scoped table and crate drill-down. |
| D03 | Crate registration and imports | Inventory actions. Individual create and bulk preview/row errors with explicit apply. |
| D04 | Label jobs and print | Inventory or crate profile. Select existing IDs, generate PDF, download, print and audit reprints. |
| D05 | Shipment management | Shipments. Filter draft, in-transit, receipt and reconciliation states; drill down to records. |
| D06 | Draft shipment editor | Shipments. Create or revise authorized drafts and review expected manifest. |
| D07 | Dispatch and receiving records | Shipments. View confirmed dispatch, batch records, outstanding items and operational audit links. |
| D08 | Location hierarchy | Locations. Searchable tree, location details and authorized edits with impact review subject to policy. |
| D09 | Staff directory | Staff & access. Scoped members, status, assigned sites, individual member detail and authorized administration. |
| D10 | Roles, grants and delegation | Staff detail or Staff & access. Review scoped roles, approved delegation and revocation with an audit trail. |
| D11 | Movement history | Inventory or crate profile. Filter confirmed events and observations. Drill down into shipment or audit record where allowed. |
| D12 | Weight records | Inventory or shipment detail. Scoped history with gross, tare snapshot and net values. |
| D13 | Incident queue | Incidents. Filter cases by scope, type and state. Open a case for permitted investigation. |
| D14 | Reports and export jobs | Reports. Filter data, inspect results and request, recover or download authorized exports. |
| D15 | Audit logs | Audit. Read-only scoped actor, action, resource and time search. |
| D16 | System settings | Settings. Authorized configuration grouped by organization and policy. Exact editable controls awaiting approval. |
| D17 | Fleet | Fleet. Scoped driver and vehicle read or administration subject to grants. |

### Coverage and gaps

- Mobile offers registration and identification, field commands and exception capture. Desktop offers label printing and bulk intake. Both can deep-link to the same crate and shipment records. Enabled mutations depend on grants and approved workflows.
- Shared states preserve a path back to the relevant record and cover expired sessions, stale scope, retry and denied access. Report jobs and label jobs require failure and expiry states as well as ready downloads.
- Recovery after case closure, temporary physical holding, site move impact preview, delegated access change review and weight policy controls need final requirements before enabling actions. D08, D10, D14–D17 and the [decision register](DECISIONS.md) identify the pending rules.
