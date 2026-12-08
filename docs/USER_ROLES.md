# User roles and permissions

The roles below are confirmed initial roles. Assignments and defaults are recommendations for sign-off. Each capability maps to an explicit permission and scope. Permission checks run on records as well as actions, including list, export, sync and attachment access.

| Capability | Super admin | Ops manager | Warehouse officer | Regional supervisor | Farm supervisor | Driver | Auditor |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Organizations, memberships, roles | Manage | Delegated staff only | | | | | Read audit |
| Locations and fleet | Manage | Manage | Read | Read | Read | Assigned | Read |
| Crate registration, import and labels | Manage | Manage | Register/reprint | Read | Read | | |
| Create and confirm dispatch | Granted | Granted | Granted | Granted | Granted | | |
| Receive at destination | Granted | Granted | Granted | Granted | | |
| Scan observations and report discrepancies | Granted | Granted | Granted | Granted | Granted | Assigned shipment | |
| Acknowledge pickup as evidence | | | | | | Assigned shipment | |
| Resolve and reconcile exceptions | Granted | Granted | | Delegated | Delegated | | |
| Correct custody or retire crate | Explicit grant | Explicit grant | | | | | |
| Record weights | Granted | Granted | Granted | Granted | Granted | | Read |
| Reports, exports and audit | Granted | Granted | Operational read | Scoped read | Scoped read | | Scoped read/export |

The approved pilot permits assigned drivers to scan, report missing, damaged or unexpected crates and acknowledge pickup as evidence. Drivers have no independent custody confirmation authority. One dispatch-authorized origin officer verifies and confirms dispatch, and a receipt-authorized destination officer confirms receipt. Module-specific driver visibility and participant details remain pending. Warehouse, regional and farm staff use named location grants with explicit descendant scope. Auditor read access applies to scoped records, including shipments, manifests, receipts, movements and cases. Export is a separate permission, with scope and pilot availability awaiting module approval. Super Administrator uses explicit organization assignment and permissions. [Pilot approvals](DECISIONS.md#pilot-operational-approvals-recorded-on-2026-12-03)

Each action independently checks membership status, permission, relevant entity relationship and location scope. Dispatch requires origin scope and an allowed destination selection. Receiving and reconciliation require destination scope. Corrections require affected location scopes. Shipment discovery allows an assigned party or authorized origin/destination user to view appropriate fields. Explicitly grant site-wide or organization-wide access through authorized administration and audit changes.

The local `FIELD_SUPERVISOR` grant is narrower than administrator or operations access. It permits receiving designated shipments, managing that user's assigned farmers at explicitly granted locations, and returning filled crates held by that supervisor to the shop. Farmers have no login. One supervisor cannot access another supervisor's farmer records or confirm their intake. At the shop, receipt can make filled crates visible as awaiting review. Separate stock approval remains disabled by default.
