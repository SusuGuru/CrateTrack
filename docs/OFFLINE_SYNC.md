# Offline synchronization

## Supported operations

After an online sign-in and initial load, cache a versioned application shell, scoped crate summaries, assigned shipments and manifest snapshots, allowed locations and freshness metadata. Use an IndexedDB partition for each account, organization and operational location. Keep queues and cached context in separate stores and enforce active partition at startup. Load the public shell offline and hydrate it from the selected local context. Protect personal data by using minimal display fields, configured expiry, queued-data retention and purge rules.

Users can create local shipment drafts, capture scans and prepare a reviewed receipt while offline. Under D09, dispatch and receipt custody confirmation require an active connection and server acceptance. Keep the locally reviewed draft at reconnect, refresh versions and permissions, show differences, and require confirmation online. If the original online response was interrupted, retry the exact command ID to determine the committed outcome.

## Replay protocol

Store each event transactionally with client UUID, schema version, actor and tenant partition, location, type, capture time, payload and optional dependency ID. Server identity comes from the current session. Link observations to an existing scoped operation when possible. For a local-only draft, sync observations independently under a scan session identifier and associate the reviewed list when the user saves the server draft. Client time is evidence. Server time and committed versions drive custody.

| UI state | Meaning and action |
| --- | --- |
| Locally recorded | Stored in a draft or scan list. The user can review and edit it. |
| Pending synchronization | Queued or sending. Keep the event until a durable terminal result. |
| Server accepted | The event was accepted. Observation acceptance appears as a scan result, while custody changes are shown only after confirmation. |
| Server rejected | A definitive validation or authorization rejection. Show reason and the permitted recovery action. |
| Requires conflict resolution | A stale snapshot, dependency conflict or incompatible shipment or crate state requires inspection and renewed confirmation. |

Replay bounded batches with stable IDs and per-event outcomes. Pause on expired authentication and resume after the original actor signs in. Use backoff with jitter and server `Retry-After` guidance for retryable failures. Process explicit dependencies in order, hold dependents when a parent is pending, and surface a conflict when a dependency fails. Renew stale permissions and reject forbidden replays. Preserve terminal results across browser reloads. Use a local sync lease to minimize multi-tab races and server deduplication to handle overlap. Superseding a rejected or conflicting event creates a new event ID with a reference to the old attempt.

Start sync on app launch, return to foreground, a successful reachability check or manual retry. Background Sync is optional where available. Keep shell asset caches versioned and service worker upgrades compatible with the pending queue. Never cache authenticated API responses in Cache Storage. Report storage exhaustion before claiming an event is saved. IndexedDB persistence is subject to browser eviction and device loss, so treat this as an explicit pilot risk. [MDN Background Synchronization API](https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API)

On explicit sign-out, revoke the server session when reachable, hide account data immediately, and purge cached private context. If pending work exists, offer sync or explicit discard before sign-out. Shared-device handling of unsent work and offline sign-out needs D11 approval. The pilot recommendation is approved individual devices for offline capture until that policy is in place.
