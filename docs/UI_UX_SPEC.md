# CrateTrack UI/UX specification

Design the mobile workflow around **choose a task → scan → review → confirm**. Use the desktop context for filtering, inspection and management. Both interfaces use the same statuses, entity IDs, permission checks and command outcomes. See the [screen inventory](SCREEN_INVENTORY.md) and [journeys](USER_JOURNEYS.md) for screen IDs and transitions.

## Navigation and context

| Surface | Structure | Context and transitions |
| --- | --- | --- |
| Mobile | Bottom navigation: Home, Shipments, Scan, Activity, Account. | Home shows organization, active site, welcome, primary Scan crate action, shortcuts for Dispatch, Receive, Transfer, Return and Track, incoming shipments, recent activity and connection status. Hide unavailable shortcuts. Scan from a shipment retains its workflow and manifest. Back returns to the work in progress. |
| Desktop | Sidebar: Overview, Inventory, Shipments, Locations, Fleet, Staff & access, Incidents, Reports, Audit, Settings. | Group weights, custody history and labels under Inventory, with linked views from related shipments. Keep dispatch and receiving records under Shipments. Use a breadcrumb or back-to-results link and restore filters and scroll context. |
| Shared | Sign in and recovery, scope selection, permission boundary, record links. | A deep link requests the current permitted scope and then opens the record if authorized. Expired or denied access gets a safe return option. Switching site while working prompts the user to keep the draft in its original scope or discard it where permitted. |

## Shared interaction model

- Begin registration and shipment forms with context already known from the selected site and authenticated actor. Use select/search controls for approved locations, vehicles and people. Preserve editable values through validation and focus the first actionable error. Derive sender and audit actor on the server.
- Show a single primary work action per mobile step. In scan mode keep the viewfinder, latest result, distinct count, “Enter code” and review action accessible. On the review step show included crates and collapsed issue groups first, with each count and reason available before confirmation. Never hide excluded crates from review.
- Review a custody command with shipment reference, from/to sites, distinct affected crate count, outstanding items when relevant and resulting effect. Label actions **Confirm dispatch**, **Confirm receipt** and **Reconcile shipment**. Display identity and timing from the accepted result. Pending, unknown and declined outcomes use explicit text and preserve a route to recovery.
- On crate details show confirmed location, custodian, intended destination and active shipment separately from observed location. A cached card shows the snapshot time. The movement timeline distinguishes confirmed movements, corrections and observations. Use a precise label such as “Most recently received observation” if server order is used and show capture and upload times separately while D17 is open.
- Use inline field errors, a persistent callout for action-blocking problems and an accessible success notification with the next useful action. Preserve an explicit row state for duplicates, missing, unexpected, damaged and already received items. A duplicate does not count twice. When record visibility is denied, keep wording generic where details would disclose a protected record.

## Responsive design review

| Reference width | Proposed layout and stress case |
| --- | --- |
| 320 px | Single column and 16 px gutters. Wrap long crate codes and role/status labels. Keep primary action and manual code entry reachable under the scanner. Put secondary scanner controls in a titled menu with accessible targets. Avoid page-level sideways scrolling. |
| 360 px | Primary low-end field layout. Show compact viewfinder, latest feedback, distinct count and review action; use vertical list cards. Long errors expand in flow without disabling access to the camera exit control. |
| 390 px | Same hierarchy. Add room for summaries and explicit quick actions. Keep text labels for navigation and status. |
| 430 px | Use extra space for action pairs where each hit area retains the target size. Preserve the scan task order and reviewed list. |
| Tablet, representative 768 and 1024 px | Use list/detail where it improves review. Collapse to single pane when filters or text resize reduce usable width. Scanner stays one task at a time, in either orientation. |
| Desktop, representative 1280 and 1440 px | Persistent navigation, filter toolbar and prioritized data table. Use a detail pane where content fits and a full detail page for complex records. At constrained widths collapse navigation and allow contained table scroll or cards. |

Review at 200% zoom, increased device text size, portrait/landscape and keyboard-only operation. Check bottom safe areas, on-screen keyboard overlap, focus restoration and accessible scan feedback. On fullscreen task routes the back or close action remains reachable even if the bottom navigation is hidden. These are specification checks. Rendered viewport, assistive technology and handset tests remain planned. [Design system](DESIGN_SYSTEM.md)

## Design review and open issues

| Finding | Design resolution or decision needed |
| --- | --- |
| Offline capture and online confirmation look similar if both use “Saved”. | Use stage-specific language and a separate unknown-outcome screen. Physical departure, local capture window and approved devices remain subject to D09, D11 and D17. |
| The original roles matrix mixed driver assignment reads and auditor reads with mutation rows. | Keep the approved driver scans, discrepancy reports and pickup acknowledgment under the assigned shipment. Reserve custody confirmation for authorized officers. Offer auditor read pages and separately authorized exports. Resource-level fields and historical scope remain pending under D14. |
| The API plan lacks finalized UI contracts for access delegation, location hierarchy impact, settings, loss disposition and detailed report/label job progression. | Screen requirements are inventoried. Confirm API coverage and action/evidence rules at module gates. Keep loss closure and direct reversals unavailable until approved. |
| Registration may need a type default or measured tare. A weight gate changes dispatch/receiving review. | Keep weight entry conditional and validation owned by the server. D02 and D04 determine input requirements and applicable points in the workflow. |
| Arrival, batch confirmation and final reconciliation can be conflated. | Use three separate labels. At partial receipt show accepted and outstanding counts side by side. D08, D10 and D16 determine disposition, blocking case rules and recovery. |
| Clipped actions, rapid camera announcements, stale data and color-only status are common usability risks. | Reserve stable primary controls, throttle polite announcements, use text and icon cues, show data freshness and test with enlarged text, poor lighting and the physical labels. |

The [screen inventory](SCREEN_INVENTORY.md) includes recovery, denied access, offline conflicts, report/download failures and exception states. Formal roster authority and pilot field evidence remain M0 blockers. Individual feature decisions are in the [decision register](DECISIONS.md).
