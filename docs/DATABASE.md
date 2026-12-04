# Database design

Use PostgreSQL with Prisma and SQL migrations. Use UUID identifiers, UTC `timestamptz`, and database-generated recorded timestamps. Record device time separately when supplied. Every organization-owned table has a required `organization_id` and tenant-safe composite foreign keys referencing a unique `(organization_id, id)` key, including links to membership actors and related shipments.

```mermaid
erDiagram
    ORGANIZATION ||--o{ MEMBERSHIP : grants
    USER_ACCOUNT ||--o{ MEMBERSHIP : joins
    MEMBERSHIP ||--o{ LOCATION_GRANT : receives
    LOCATION ||--o{ LOCATION_GRANT : scopes
    LOCATION o|--o{ LOCATION : parents
    ORGANIZATION ||--o{ CRATE : owns
    CRATE_TYPE ||--o{ CRATE : classifies
    SHIPMENT ||--o{ SHIPMENT_ITEM : contains
    CRATE ||--o{ SHIPMENT_ITEM : appears_on
    SHIPMENT ||--o{ RECEIPT_BATCH : receives
    SHIPMENT ||--o{ EXCEPTION_CASE : raises
    CRATE ||--o{ MOVEMENT_EVENT : records
    CRATE ||--o{ SCAN_OBSERVATION : observes
    CRATE ||--o{ WEIGHT_MEASUREMENT : weighs
```

| Entity | Fields and ownership |
| --- | --- |
| Organization, UserAccount, Membership, Role, Permission | Organization lifecycle, global account identity and password hash, tenant membership status, role bindings and stable capability keys. Use separate role assignment and role-permission joins. |
| Location, LocationGrant | Tenant, parent, code, name, configurable kind, active flag. Grant references member, role and location, with explicit descendant coverage. Organization-wide grants are explicit. |
| DriverProfile, Vehicle | Tenant-owned, active flag, optional linked driver account through membership, vehicle code and registration identifier. Historical shipments retain assigned references. |
| CrateType, Crate | Type with suggested tare. Crate has unique global public QR token, tenant-unique normalized human code, unit tare, condition, lifecycle, last confirmed location, current custodian membership, registration actor and timestamp, version. Active shipment is derived from the unique active shipment item. |
| Shipment, ShipmentItem | Shipment reference, purpose, origin, destination, sender, receiver, driver, vehicle, expected arrival, status, version, dispatch, first and latest receipt timestamps, and reconciliation actor/time. Item holds crate, its manifest version at dispatch, assignment and receipt state. |
| ReceiptBatch, ReceiptItem, ExceptionCase | Batch with shipment, actor, server timestamp and command ID. Items map accepted crates to expected manifest rows. Exception captures type, shipment, relevant receipt or observation, resolution actor, evidence and status. Unknown scans can reference a protected input fingerprint without a crate link. |
| ScanObservation, MovementEvent | A scan has operation/session context, actor, location, client timestamp and server sequence; restrict raw payload storage. Movement includes event type, actor, effective and recorded times, prior and resulting location and custodian, crate version, shipment or adjustment reference, and reason. |
| WeightMeasurement, Incident, Attachment | Measurement stores gross, tare snapshot, net and actor, with optional shipment context. Incident links affected records and classification. Attachment carries private object key, validation and scan status. |
| Session, CommandReceipt, AuditEvent, OutboxEvent | Session token hash, account and expiry. Command ledger keyed by tenant, member and command ID with canonical payload hash and response. Audit captures actor, action, resource, reason and redacted changes. Outbox stores committed message identity and delivery state. |

## Integrity and query design

- Enforce one active shipment item per crate with a partial unique index on tenant and crate ID where assignment is active. Enforce one item per shipment and crate, and at most one accepted receipt per manifest item. Draft items do not reserve inventory.
- Never reuse identifiers. Keep retired rows and block updates to identity fields. Restrict deletion of referenced data. Preserve origin and destination IDs even if a location is deactivated.
- Enforce location acyclicity by validating ancestor paths under a transaction that serializes hierarchy writes per organization, with a database trigger as the write guard. Validate grants after hierarchy changes.
- Use `numeric(10,3)` kilograms for weights. Check nonnegative tare and gross greater than or equal to tare. Store or generate exact net using decimal arithmetic. API decimal values are strings.
- Sequence movement per crate using its committed version. Index shipment by organization, destination, state and creation time; index inventory by organization and confirmed location; index observations by crate and server sequence; index audits by tenant, timestamp and resource.
- Set history tables to insert/read for the application database role. Keep migration and operational roles distinct. Use reviewed SQL for partial indexes, triggers, and check constraints. Exercise schema changes against real PostgreSQL.
- Require each receipt item to reference a receipt batch and manifest item in the same shipment and organization. Define driver acknowledgment evidence and substitution case linkage in the M3 data design. Keep the assigned driver, command actor and confirmed custodian distinct.

Latest observed location comes from the newest accepted observation in server order, with its capture time shown. A delayed upload may represent an older physical sighting. The UI surfaces capture and upload time when they differ. Confirmed location stays at origin in transit and is paired with a clear in-transit indication and current custodian. See [State machines](STATE_MACHINES.md).
