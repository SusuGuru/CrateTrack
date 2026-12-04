# FarmMate pitch FAQ

| Question | Suggested answer |
| --- | --- |
| Why QR codes? | A QR label gives phone cameras a direct way to resolve a permanent crate identity. It speeds lookup without requiring staff to type the whole code. The human-readable code remains a fallback. Print material and scan reliability need testing on FarmMate crates. |
| Why not start with a native mobile app? | A PWA gives field staff a browser entry point and can be installed where supported. The same platform serves desktop management. Verify camera, installation and offline behavior on the pilot phones before considering native development. |
| What happens without internet? | Under the proposed policy, a previously initialized and authorized device can capture observations and prepare a review. Dispatch and receipt still await server confirmation. If a response is lost, recover the same attempt. FarmMate must approve the physical outage procedure. |
| Can crates be tracked in real time? | The design shows the latest information the server has accepted, with timestamps and separate observed and confirmed locations. The QR label provides identity when scanned. It has no live location signal. |
| Can the system identify missing crates? | It can show expected crate identities that have no accepted receipt and preserve their last confirmed custody. Physical loss still requires investigation. |
| Who controls access? | FarmMate controls pilot participation through a formally confirmed approver and explicit roles and location grants. A designated company administrator manages access and may delegate limited site authority. The backend enforces and audits access. The actual roster approver is pending formal confirmation. |
| How are custody changes verified? | An authenticated, authorized officer confirms the reviewed transaction. The server rechecks permissions, eligibility, assignment and versions, then records the movement and audit together. A scan or driver acknowledgment is evidence. |
| What happens if the driver changes? | Before dispatch, amend the draft and re-verify. After dispatch, open a case with the reason and evidence. A confirmed custody change needs a separate authorized and audited action. |
| What does FarmMate need to provide? | A formal roster approver, operational contacts, a representative route, crates and label samples, device and connectivity information, and input on weighing, outages and exceptions. Agree what to measure and provide baseline evidence where possible. |
| How long might implementation take? | Timing depends on gate closure, agreed pilot scope, available staff and devices, and field acceptance. The roadmap defines work and acceptance by phase. An estimate can follow after scope and dependencies are confirmed. |
| What has actually been built so far? | The project has a technical blueprint, product and UX specifications, an operational review, a readiness plan and pitch documents. Application implementation and deployment have not started. |

[Pitch brief](FARMMATE_PITCH_BRIEF.md) · [Pilot readiness](PILOT_READINESS.md) · [Roadmap](ROADMAP.md)
