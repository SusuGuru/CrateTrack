# CrateTrack design system

Use neutral working surfaces, a restrained agricultural green and straightforward typography. Place the operator's current task, status and primary action first. Use icons where they improve recognition and pair unfamiliar icons with labels. Operational numbers must come from an authorized data source.

## Foundations

| Token | Proposed values | Usage |
| --- | --- | --- |
| Surfaces and text | White `#FFFFFF`, canvas `#F5F7F4`, text `#18271E`, secondary `#4B5B52` | White cards or panels against a light neutral canvas. Use text and structure to show hierarchy. |
| Brand and focus | Green `#11633D` with white text, focus `#215DAB` | Primary action, selected state and a distinctly visible focus ring. |
| Error, warning and information | `#9B252A`, `#754600`, `#215DAB` | Status text and icons on verified light backgrounds. |
| Typography | System sans, 24/30 page titles, 18/24 section titles, 16/24 body/forms, 14/20 secondary copy | Use tabular numerals for weights and counts. Keep critical values and labels readable at increased text sizes. |
| Spacing and shape | 4 px base, 8/12/16/24/32 px scale, 16 px mobile gutter, 8 px field/card radius | Group related information. Keep repeated rows aligned. Provide a 48 px minimum primary mobile hit area and safe-area padding. |

Treat these as starting tokens. Verify WCAG 2.2 AA contrast in actual normal, hover, focus, error and selected pairs. Use focus outlines with adequate spacing against both card and canvas. Respect reduced motion, target spacing and user font sizing. Preserve browser zoom and semantic reading order.

## Components

| Component | Default and behavior |
| --- | --- |
| Buttons | One prominent action within a task step. Secondary actions are outlined or text buttons. Use a named danger action only for a permitted consequential operation. During an in-flight command use an inline progress label and prevent duplicate submissions. |
| Inputs and search | Persistent label, optional helper and matching inline error. Use keyboard-appropriate input modes and clearable search. Prefill trusted context and display read-only derived values distinctly. |
| Cards | Lead with crate code or shipment reference, then the relevant status, site and next action. Entire cards may navigate when they contain no competing controls. |
| Tables | Use semantic headers, labeled sorting and row links; keep units in headers and align quantities. On narrow surfaces prioritize columns, preserve accessible detail, and contain sideways scroll where needed. |
| Navigation | Mobile bottom bar uses icons and text, clear selected state and safe-area padding. Desktop groups use labels, breadcrumbs and a visible selection. Preserve context when moving between related records. |
| Dialogs and drawers | Use for focused review. Present the affected entity and effect before action. Support Escape where safe, explicit close, correct focus trapping and return focus. Use full-page or sheet on small screens for multi-step tasks. |
| Status indicators | Text and simple icon together. Separate sync, shipment, exception and condition status. Place uncertainty near the affected action. Use a polite live region for batched scanner feedback; avoid announcing repeated duplicates. |
| Empty, loading and errors | Distinguish empty dataset, no filter matches, offline cache miss and denied access. Use stable skeletons for first load and progress text for long operations. Errors explain repair or safe return. Keep stale data labeled with its freshness where permitted. |

## Operational status vocabulary

| Label | Meaning and next action |
| --- | --- |
| Locally captured | Saved on this device. Operator can review or queue it where permitted. |
| Pending synchronization | Queued or currently sending. Show pending count and retry when available. |
| Server accepted | Server accepted the event. Use additional copy such as “Observation accepted” or “Receipt confirmed” to identify the outcome. |
| Rejected | Server rejected the event or command. Explain the authorized next action. |
| Conflict requiring review | Current records or scope differ. Refresh and review before a new attempt. |
| Confirmation outcome unknown | An online command response was interrupted. Recover the same attempt before initiating another confirmation. |

Use independent chips for shipment progress, condition and exceptions. “Partially received” describes the shipment, “Damaged” describes condition, and “Missing” describes a discrepancy. Their combined presence must remain legible on a 320 px card. [UI/UX specification](UI_UX_SPEC.md)
