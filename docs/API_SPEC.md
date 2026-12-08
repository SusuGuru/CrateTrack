# REST API specification

Define OpenAPI before implementing each module. JSON, UTC ISO 8601 timestamps, UUID IDs and string decimals. Paths below are relative to `/api/v1`. Resolve tenant from the selected membership and cross-check resource ownership. An authorized location context is selected with `X-Location-Id` for operational calls. The server derives actor and validates the selection at the time of every command.

| Method and route | Input and outcome |
| --- | --- |
| POST /auth/login, GET /auth/session, POST /auth/logout | Login with credentials and establish a cookie session, list current grants, or revoke the current session. Session selection authorizes a membership in multi-membership accounts. |
| POST /auth/session/membership, POST /auth/recovery/start, POST /auth/recovery/complete | Select an active membership and rotate session scope. Accept account recovery requests and consume a valid one-time recovery token on reset. |
| GET, POST /locations, PATCH /locations/{id} | Hierarchy discovery by scope and managed creation and amendment, including parent and active status. |
| GET, POST /memberships, /roles, /drivers, /vehicles | Scoped browse and management. Add explicit grant, revocation and deactivation actions. |
| GET, POST /crates, GET /crates/{id} | Filtered inventory, registration and crate summary. Include condition, lifecycle, tare, confirmed and observed locations, custodian, active shipment and allowed actions. |
| GET /crates/{id}/movements, GET /crates/{id}/observations | Paginated confirmed and observed histories with timestamps and actor fields permitted by scope. |
| POST /crates/resolve, POST /scan-observations | Authorized lookup by QR token or tenant crate code, and explicit observation recording with workflow/location context. POST lookup keeps tokens out of URLs. |
| POST /crate-imports, POST /label-jobs | Preview/apply a validated bulk registration job and render print artifacts. Job status and authorized downloads use the job identifier. Reprint reads the existing token. |
| GET, POST /shipments, GET, PATCH /shipments/{id} | Filtered shipment lists, draft creation, details and versioned draft edits. Fields include destination, receiver, driver, vehicle, purpose, arrival time and reviewed manifest. |
| POST /shipments/{id}/dispatch | Confirm reviewed draft. Commit shipment version, assignments, movement and audit as one unit. |
| POST /shipments/{id}/receipts | Record a receipt batch including reviewed expected crate IDs and discrepancy observations. Return new shipment and item states, accepted crate IDs and exception IDs. |
| POST /shipments/{id}/reconcile, POST /shipments/{id}/cancel | Close an accounted-for shipment or cancel an undispatched draft. |
| GET /exceptions, POST /exceptions/{id}/resolve | Inspect eligible cases and record a resolution code, reason and evidence reference. |
| POST /crates/{id}/adjustments, /crates/{id}/weights | Versioned correction with reason and authorized proposed values, or a measurement with gross weight and optional shipment reference. |
| GET /operational-context, POST /sync/events | Minimal scoped cache snapshot and bounded replay of typed events. |
| GET /audit-events, GET /reports, POST /exports | Scoped history and report queries, plus asynchronous exports with separate status and download. |
| GET, POST /incidents, POST /attachments | Manage incidents and allocate authorized uploads with a validation/finalization step. |
| GET, PATCH /notifications | Read notifications and update read status for the signed-in member. Notify only currently authorized recipients. |

## Command contract

The local farmer-custody slice adds `GET /farmers`, `GET /farmers/:id`, `POST /farmers`, `PUT /farmers/:id/status`, and `POST /farmers/:id/issues`, `/returns`, and `/cases`. Farmer access requires the owning supervisor's explicit location grant. Issue and return requests send accepted observation IDs. Submit observations with `farmerId` and `farmerAction` in place of shipment context, including in the existing sync queue. A mismatched scan cannot enter a confirmation. Site shipment drafts accept an optional `recipient` to designate an eligible field supervisor. Shop stock approval via `POST /crates/:id/stock-approval` is disabled by default.

The approved pilot requires assignment-scoped driver observation, discrepancy reporting and pickup acknowledgment as evidence. For driver changes before dispatch, revise and re-verify the draft. After dispatch, substitutions and disputes need a case with supporting evidence, with any custody change separately authorized and audited. The routes above are a baseline. Specify acknowledgment evidence, driver-change case linkage, and any dedicated follow-up command in the M3 contract. Current authorization is checked for every replay. [Business rules](BUSINESS_RULES.md#driver-evidence-and-changes)

Custody mutations send `Idempotency-Key` as a UUID, `expectedShipmentVersion` where applicable, and reviewed crate versions for custody-changing items. Dispatch uses the saved draft manifest and its version. Receipt body includes accepted items with expected crate versions and conditions, observation IDs for duplicates or unexpected scans, and discrepancy notes where required. Reconciliation checks an expected shipment version. Reject unknown fields and bound strings and arrays. Reconciliation does not infer receipt from scan events.

Persist the canonical target/method/body fingerprint with the command receipt. Replay the saved result for the same key and fingerprint after current access checks. Respond with conflict for changed input under the same ID. Save success with its custody effects in one transaction and persist final business rejects without custody writes. Retry transient failures using the same ID. Keep receipt retention at least as long as any supported retry window and design a durable replay tombstone for committed movement IDs.

Key responses are 201 for created records, 200 for state/result, 401 for missing sessions, 403 for denied actions within visible scope, 404 for inaccessible records, 409 for version or idempotency conflicts, 422 for invalid commands and 429 for rate limits. Validation errors include a stable code, optional field or crate ID when authorized, and a correlation ID. List endpoints use stable cursor pagination and bounded page sizes.

`POST /sync/events` returns 200 for a well-formed envelope with per-event results, including `accepted`, `rejected`, `conflict` and `retry`. Map terminal results to the queue states in [Offline synchronization](OFFLINE_SYNC.md). Auth and schema errors can reject the whole envelope.
