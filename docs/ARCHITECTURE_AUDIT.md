# Architecture audit

This is a design review of the proposed system and current repository baseline. Implementation, operational effectiveness and deployment readiness require later verification.

| Risk | Priority | Mitigation and evidence required |
| --- | --- | --- |
| Two officers dispatch the same crate or race to receive it | Critical | Active assignment uniqueness, receipt uniqueness, ordered locking and atomic commands. Run concurrent PostgreSQL tests and verify one committed outcome. |
| Retry repeats custody or an event is lost after a timeout | Critical | Commit effect and command receipt together, retain replay tombstones and run lost-response tests. |
| Wrong tenant or location leaks through queries, exports or jobs | Critical | Tenant keys, composite relationships, centralized grants and scoped worker inputs. Test each cross-scope entry point before pilot and isolation again before independent organizations. |
| Missing or disputed shipment closed prematurely | High | Keep active assignment and custody for outstanding crates. Require case resolution and all items accounted for. Resolve D10 with a real discrepancy walkthrough. |
| Offline queues lose records or reuse stale access | High | Foreground retries, partitioning, expiry, explicit storage errors and server authorization. Test eviction, shared devices, revocation and reconnect. |
| Camera, labels or large manifests slow low-end phones | High | Pilot phone and printer tests, inventory cache sizing, batched rendering and manual fallback. Capture session duration, rendering performance and failure rates. |
| ORM hides unmodeled database constraints | High | Reviewed SQL and automated migration/rollback rehearsal for partial uniqueness, hierarchy and immutable history. |
| Excess operational reliance on one environment | High | Private production services, backup and restore drills, pre-release runbooks and agreed recovery targets. |
| Policy mismatch around driver custody and weights | High | Confirm D02–D04, D08 and D13 with role and shipment examples before affected implementation gates. |

Prototype only the technical proof points after approval. Open questions and sign-off owners are tracked in [Decisions](DECISIONS.md). The current stage is recorded in [Implementation status](IMPLEMENTATION_STATUS.md).
