# Infrastructure plan

Use separate development, staging and production configuration. Recommend a dedicated production AWS account, HTTPS at an Application Load Balancer, separate ECS Fargate services for Next.js and NestJS, private RDS PostgreSQL, and private encrypted S3 for labels, attachments and exports. Route `/api/*` to the API on the same host. Run outbox processing as a worker from the API codebase with independently scoped credentials. Keep network access between components and to managed dependencies narrowly scoped.

## Delivery

- Standardize local development with a pinned package manager, environment template, reproducible PostgreSQL instance and synthetic seed data. Confirm the local container workflow after approval.
- Manage cloud resources as reviewed infrastructure as code. Tag environments and resources, set budgets and restrict deployment identities. Use short-lived CI credentials and store runtime secrets in Secrets Manager.
- CI runs lint, types, unit and PostgreSQL integration tests, contract checks, application builds and browser smoke checks. Publish immutable images after scans. Run migrations as a one-off task with a dedicated database role, then roll out services with readiness probes. Use additive changes before dropping any field still read by deployed versions.
- Keep prior images available and use backward-compatible rollback. For destructive schema changes, agree a maintenance and recovery plan. Keep service-worker and API contracts compatible with supported cached clients and pending events.

## Operations

Monitor API latency and errors, auth anomalies, queue age, receipt conflicts, transaction retries, outbox backlog, worker failures, database capacity and storage failures. Correlate with request and command IDs while redacting secrets. Maintain on-call runbooks for delayed synchronization, stuck label jobs, incorrect custody projection and database recovery.

Configure automated backups, point-in-time recovery and restore drills. Validate restored totals and the latest movement versions before reopening writes. Confirm AWS region, residency, connectivity, availability budget, retention and recovery objectives with owners. Staging must support field-device HTTPS testing and representative synthetic manifests.
