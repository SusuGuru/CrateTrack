# CrateTrack mobile PWA

Field staff can open the PWA and start a scan directly. Permission-scoped tasks reuse one scanning interaction. The app prioritizes fast positive feedback, one-handed review and reliable recovery over dense dashboard content. [UI/UX specification](UI_UX_SPEC.md) · [Screen inventory](SCREEN_INVENTORY.md)

## Field layout

| Task | Top area | Work area | Thumb-area control |
| --- | --- | --- | --- |
| Home | FarmMate, selected site, welcome and connectivity status | Scan crate, permitted shortcuts, incoming and recent activity | Bottom navigation with Scan central |
| Scan | Back/exit, task title, site or shipment reference | Viewfinder, torch if supported, permission state, last result and distinct count | Enter code, review scans or open scanned crate as appropriate |
| Review | Task reference, sites and scope | Eligible or accepted portion, grouped issues and any approved weight prompt | Confirm dispatch or receipt when enabled, with recovery path if interrupted |
| Activity | Current site and queue status | Local work, pending items, definitive outcomes and conflicts | Retry eligible items or open an individual recovery task |

Keep controls reachable when the keyboard is open. At 320/360 px stack labels and use an overflow menu for secondary camera options. At 390/430 px keep the same interaction order and allow wider status copy and side-by-side secondary actions where targets fit. Tablets may show manifest and scanner results in separate panes while keeping one primary action. See [responsive targets](UI_UX_SPEC.md#responsive-design-review).

## Camera and identity

Request camera permission after an explicit action over HTTPS. Prefer the rear camera and keep ZXing behind a browser adapter. Decode frames on-device and avoid retaining frames. Show a concise permission-denied or device-unavailable explanation with manual code entry available in the same task. Offer camera switching and torch when supported. Pause on interruption and release camera tracks on exit, switch or suspension.

Accept the proposed constrained versioned identifier format from the blueprint, such as `ct:v1:<opaque-token>`. Reject unsupported versions and treat URLs as unrecognized input. Resolve via the authorized API or approved cached context. Suppress repeated frames in a scan session, maintain a distinct crate set and surface repeat observations without inflating shipment quantities. Provide visible feedback first, with optional sound or vibration on supported devices. Bundle feedback updates and avoid per-frame requests. Keep the camera and scanner module off unrelated routes.

## Offline and confirmation behavior

Installability is an enhancement to the browser path. Provide a versioned app shell and scoped IndexedDB context only following online initialization and subject to device policy. Cache minimal permitted context, store its timestamp and partition by account, organization and site. Use local transaction storage for scans and stable event IDs. Treat storage exhaustion as a visible save failure and retain an actionable recovery path. Offline capture on shared devices requires policy approval.

| Situation | Operator sees and can do | Data consequence |
| --- | --- | --- |
| No prior online setup or usable scope | Sign in online or exit. | No offline work starts without verified context. |
| Connection drops before or during scan | Keep locally captured records and show saved/pending status. Mark uncached values unverified. Manual entry remains available within the approved context. | Only local input exists until authorized replay. Observations have no custody effect. |
| Connection drops after Confirm | Show confirmation outcome unknown and preserve the original attempt. Open recovery from Activity; reauthenticate if required. | Preserve command ID, payload and context. Request outcome by authorized replay of the same attempt. Prevent a new confirmation until the original is resolved. |
| Reconnect with a queue | Show accepted, rejected and conflict counts. Review stale manifests, changed permissions and unauthorized or unidentified scans before confirmation. | Replay approved event types with stable IDs. Server revalidates permissions and versions. Never use last-write-wins for custody. |
| Sign out or access changes | Separate account-scoped work and show permitted recovery or discard options. Display a safe sign-in requirement when access expires. | Recheck current scope before replay. Follow approved expiry, purge and shared-device policy. |

D09's proposed baseline allows offline capture and review with online dispatch and receipt confirmation. Physical departure, arrival handling and uncertainty procedures remain awaiting approval. D11 and D17 define supported devices, browser modes, context lifetime and delayed observation display. [Offline synchronization](OFFLINE_SYNC.md) · [Pilot readiness](PILOT_READINESS.md)

## Field acceptance

Use actual pilot handsets, including representative low-end Android and selected site/browser modes. Test mobile widths 320, 360, 390 and 430 px, tablet and desktop fallback for field routes. Check enlarged text, daylight and low light, long labels, camera denied, manual entry, rapid repeated scans, interrupted app, offline capture, queued conflicts, same-key recovery and partial receipt. Compare finalized counts to the manifest and ensure a captured scan cannot display as confirmed custody. Tests await application implementation and approved devices. [Testing](TESTING.md)
