# State machines

The following are proposed state names and transitions, subject to [operating decisions](DECISIONS.md). Only accepted server commands transition authoritative state.

## Shipment

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> CANCELLED: Cancel before dispatch
    DRAFT --> DISPATCHED: Confirm nonempty manifest
    DISPATCHED --> PARTIALLY_RECEIVED: Receive subset
    DISPATCHED --> RECEIVED: Receive all
    PARTIALLY_RECEIVED --> PARTIALLY_RECEIVED: Receive another subset
    PARTIALLY_RECEIVED --> RECEIVED: Receive remaining crates
    RECEIVED --> RECONCILED: Resolve blocking cases and close
```

An exception-only receipt review can create cases without changing shipment state. Open case flags are orthogonal to shipment status: missing, unexpected, damaged and disputed are visible independently. Reopening a reconciled shipment and reversing an accepted dispatch require explicit company policy. Recommended baseline uses separately audited corrections and keeps the historical shipment milestones.

## Crate lifecycle and custody

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE: Register
    AVAILABLE --> IN_TRANSIT: Confirm dispatch
    IN_TRANSIT --> AVAILABLE: Confirm normal receipt
    IN_TRANSIT --> ON_HOLD: Confirm receipt with hold
    AVAILABLE --> ON_HOLD: Place inspection hold
    ON_HOLD --> AVAILABLE: Release after inspection
    AVAILABLE --> RETIRED: Authorize retirement
    ON_HOLD --> RETIRED: Authorize retirement
```

Condition is separately `SERVICEABLE`, `DAMAGED` or `UNASSESSED` as recorded by operations. Recommended dispatch eligibility requires available, serviceable and unassigned. A damage observation in transit may open a case; it leaves lifecycle and custody intact until a confirmed receipt or authorized adjustment. Retirement is permanent, and is barred during active assignment. A custody correction across locations or custodians uses a new movement event. Every availability transition must preserve the assignment invariant.

| Operation | Confirmed location | Custodian | Active assignment |
| --- | --- | --- | --- |
| Register | Registration location | Designated member | None |
| Observe | Unchanged | Unchanged | Unchanged |
| Dispatch | Origin | Linked driver where applicable. Unlinked-driver custody details pending. | Shipment |
| Driver pickup acknowledgment or substitution case | Unchanged | Unchanged until a separate authorized and audited custody action | Unchanged |
| Receive expected crate | Destination | Authorized receiving member | Released for that crate |
| Miss or dispute without confirmed receipt | Last recorded location | Last confirmed custodian | Retained |

## Dispatch, receive, transfer and return

```mermaid
flowchart TD
    A["Choose destination, receiver, driver and vehicle"] --> B["Scan origin manifest and review"]
    T["Transfer, distribution or return"] --> A
    B --> C["Confirm dispatch atomically"]
    C --> D["Open shipment at destination and scan"]
    D --> E["Review manifest and exceptions"]
    E --> F["Confirm receipt batch"]
    F --> G{"Any outstanding crates?"}
    G -->|Yes| D
    G -->|No| H["Resolve blocking cases and reconcile"]
```
