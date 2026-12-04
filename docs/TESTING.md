# Testing and release acceptance

Run unit tests for validation and state rules, API integration tests against migrated PostgreSQL, and browser flows with realistic synthetic shipments. Use camera adapter fixtures in automated tests and actual printed codes and rear cameras in field trials.

| Suite | Required check and expected result |
| --- | --- |
| Registration and labels | Reject duplicate codes and immutable identity edits. Reprints and retirement preserve the token; QR payloads carry identity only. Support validated bulk import with row error reporting. |
| Hierarchy and scope | Reject cyclic edits including concurrent reparenting. Verify nested location grants, deactivation and tenant isolation across lists, lookups, commands, files, exports and sync. |
| Dispatch | Wrong origin, damaged/held, retired, duplicate and otherwise active crates cannot dispatch. Competing dispatches for a crate produce one assignment. A failed write leaves no partial shipment or movements. |
| Handover and substitution | An assigned driver can record pickup evidence without changing custody. Only an authorized origin confirmation effects dispatch. A draft driver change requires re-verification. A post-dispatch substitution creates an evidence-backed case, with any custody change separately authorized and audited. |
| Receiving | Complete, partial, empty exception review, late receipt, damage and dispute. Repeated receipt creates one movement per item. Unexpected scans stay exceptions. Missing items keep existing custody across batches. |
| Custody and audit | Observation alone keeps custody unchanged. Correction appends actor, reason and links. History writes and unauthorized administrative actions are blocked. |
| Tare and reports | Decimal subtraction is exact, gross below tare fails, historical measurements survive crate tare edits, and report totals reconcile to committed inventory. |
| Offline and replay | Open an initialized app offline, scan, reload, reconnect, expire/revoke a session, handle conflicts and storage errors, simulate lost responses, duplicate requests, overlapping tabs and an interrupted upgrade. No provisional custody appears confirmed. |
| Security | Cookie settings, session rotation and revocation, CSRF, rate bounds, privilege changes, forged scope, upload quarantine and report downloads honor the security specification. |
| UX | Validate 320, 360, 390, 430 px and tablet/desktop, with priority on 360 and 390. Run Home, Scan, Dispatch, Receive, Transfer, Return, Track and offline review. Check overflow, focus, touch, text resizing, feedback and camera release. |
| Field and recovery | Test low-end Android camera startup, poor lighting, glare, dirty labels, long scan sessions, permission denial and manual entry. Rehearse restore and check shipment and history integrity. |

Before pilot, agree representative manifest sizes, target device list and latency budgets from field measurements. Test long batches, peak simultaneous confirms, poor connectivity and recovery with those targets. Require repeatable checks and recorded evidence for critical workflows and rollback. Log defects with reproduction conditions and owner. [Roadmap](ROADMAP.md)
