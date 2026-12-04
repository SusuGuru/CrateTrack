# CrateTrack desktop administration

Desktop managers and authorized auditors use the same records and permission model as the field PWA. The management interface prioritizes finding work, comparing records, reviewing effects before changes and opening the evidence behind each status. On tablet or mobile-width desktop routes preserve readable detail and scoped actions. [UI/UX specification](UI_UX_SPEC.md) · [Screen inventory](SCREEN_INVENTORY.md)

## Navigation and workspaces

| Workspace | Content and primary interaction |
| --- | --- |
| Overview | Real scoped signals for on-hand crates, in-transit assignments, open discrepancies and recently confirmed shipments when defined. Each count links to the filtered list. Show timing and definitions. Use “Unavailable” when a source is absent and zero only for a verified empty result. |
| Inventory | Search crate code, site, condition and lifecycle. Open crate profile with confirmed custody, observation freshness, active shipment, weight and movement history. Authorized operators can register/import and produce labels. |
| Shipments | Filter by origin, destination, purpose and progress. Review drafts, manifest, dispatch records, receipt batches, outstanding crates and reconciliation. Keep case review linked to shipment and crate. |
| Locations and fleet | Search the location hierarchy, inspect scoped subtree and view configuration impact before authorized edits once policy is confirmed. Manage permitted driver and vehicle records. |
| Staff & access | View membership status, individual role/location grants, delegation and recent changes. Review effective scope before grant/revoke. Require explicit company-wide and subordinate-scope permissions. Company administrators retain oversight. |
| Incidents | Triage open, under-review and resolved cases with linked evidence and history. Only approved actions may change case state. Custody corrections remain separately authorized and audited. |
| Reports | Select report, permitted site and date range. Present definitions, time range and source. Export jobs show queued, ready, failed and expired with current authorization at download. |
| Audit | Read-only filters for actor, action, resource, location and time. Link permitted entity records and display changes with protected fields redacted. |
| Settings | Scoped organization configuration and policy summary. Show which settings are editable and who can change them after approval. |

## Management interaction patterns

- Use a persistent sidebar at desktop widths with selected item, organization and active scope visible. Keep global search or filters scoped to the active context. Preserve filters, sort order and pagination on return from a detail page.
- Use a table toolbar with search, site/date/status filters and clear-all. Keep loading stable and preserve prior results during refresh with explicit freshness. Use real pagination. Rows link to details. Selectable rows support preview before approved bulk actions. Bulk registration displays file validation, row errors and an explicit apply result, without silently dropping rows.
- Open shipment and crate summaries beside a list when space permits. Use a full page for detailed timelines, receipt review, role edits and evidence inspection. On compact layouts switch to prioritized rows/cards, label contained table scrolling, and expose every omitted field on detail.
- Before an access change show the member, role, site or organization, descendant coverage and resulting change. Prevent self-grants and scope escalation. Display rejection after a concurrent permission update and preserve only fields safe for the current scope.
- Label and export jobs have a visible progress detail, printable or downloadable artifact when ready and actionable retry when safe. Show reprint identity and reason, rather than exposing a control that could create a fresh QR identity. Label printer/formats remain subject to D12.

## Role-specific handling

Company administrators and explicitly delegated managers see only the approved administration actions. Operations managers have scoped operational lists and review. Warehouse officers and farm or regional supervisors can view their permitted sites and tasks when using desktop. Driver experience is predominantly mobile with assigned context under D03/D13. Auditors use read-oriented views and specifically authorized exports. Revalidate scope on navigation and mutation, including asynchronous artifacts.

## Data and acceptance

Show authoritative data timestamps and report definitions where calculations could be misunderstood. In-transit counts and on-hand stock must follow agreed definitions. Invented figures do not appear in design examples or initial dashboard state. Weak connectivity may interrupt reads. Label previously rendered information stale where policy permits and recover after reconnect. Administrative mutations and protected file operations require current server access.

Review design fit at tablet and desktop widths, at 200% zoom, and with long references, empty datasets and interrupted jobs. Verify keyboard navigation through filters, table rows, drawers and dialogs. Test delegated scope, permission revocation between list and detail, concurrent edits, and file access before release. Role delegation rules are approved at the M1 foundation level. Report calculations, historical scope, operator exceptions and editable system policy controls require module-specific approval. [Decision register](DECISIONS.md) · [Testing](TESTING.md)
