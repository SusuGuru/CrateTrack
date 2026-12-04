# Architecture

## How the planned platform fits together

Operators use CrateTrack on a phone and managers use it on a larger screen. Both send requests to the same backend, which checks who is acting and which location and shipment the person is allowed to access. The database keeps the accepted record. A phone can capture scans locally under the proposed offline policy, then send those observations for validation. An accepted custody command checks current state and writes the new custody and audit entries as one transaction. If the response is lost, recovering the same attempt avoids creating a second movement.

| Technology | What it contributes and why it fits |
| --- | --- |
| Next.js, React, TypeScript and Tailwind CSS | Next.js and React assemble the field and desktop screens in one web project. TypeScript helps teams keep data shapes consistent. Tailwind CSS provides shared rules for spacing, layout and responsive components. |
| NestJS and REST | NestJS organizes the server modules. REST gives both interfaces a common set of documented requests for lookup, confirmation, sync and reporting. |
| PostgreSQL and Prisma | PostgreSQL stores related records and enforces constraints such as one active shipment assignment per crate. Prisma provides typed database access. Reviewed migrations define rules that must hold regardless of caller. |
| ZXing, PWA, IndexedDB and Dexie | ZXing reads codes in the browser. PWA capabilities support an installable shell where available. IndexedDB holds approved local data and Dexie makes those stored queues and records easier to manage. |
| AWS | The proposed hosting uses managed database and storage services plus separate application services behind one secure entry point. Private storage and scoped access protect files and exports. |

Start with one API organized by business function and one transactional database. Index scoped queries and move long print or export jobs to a worker. Measure workload before scaling application or database capacity. Verify tenant isolation and data ownership before any second company can use the platform. These are design choices for later implementation.

## Recommended stack

| Layer | Recommendation | Rationale |
| --- | --- | --- |
| Web | Next.js App Router, React, strict TypeScript, Tailwind CSS and shadcn/ui components | Mobile operational routes and desktop management in one web app. Load the scanner only on scanner routes; build a precacheable shell for offline entry. |
| API | NestJS on a supported Node.js LTS, versioned REST and OpenAPI | Modular monolith with one set of application services for interactive and replayed commands. |
| Data | Managed PostgreSQL and Prisma with reviewed SQL migrations | Relational invariants and transactions for custody, with explicit SQL for constraints the ORM cannot express. |
| QR and local data | ZXing browser adapter, server-side label rendering, Dexie over IndexedDB, web manifest and service worker | Camera decoding stays on the device. The queue survives reloads within normal browser storage limits. |
| Hosting | AWS ALB, ECS Fargate, RDS PostgreSQL, S3, Secrets Manager and CloudWatch | Same-origin routing, isolated database, private artifacts and managed operations. |

Pin tool and dependency versions after checking support and compatibility in M1. Use same-origin `/api/v1` routing. Start with PostgreSQL-backed server sessions and a transactional outbox. Revisit session storage or job infrastructure only against measured need. Next.js supplies manifest support, and the service worker and offline data policy need explicit design. [Next.js PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps)

```mermaid
flowchart LR
  UI["Mobile operations and desktop administration"] --> EDGE["Same-origin HTTPS"]
  UI <--> LOCAL["Service worker shell and IndexedDB"]
  EDGE --> WEB["Next.js web app"]
  EDGE --> API["NestJS REST API"]
  API --> DB["PostgreSQL"]
  JOB["Outbox and scheduled jobs"] --> DB
  API --> S3["Private S3 objects"]
  JOB --> S3
```

## Repository layout after approval

`apps/web` contains web routes, scanner adapters and offline storage. `apps/api` contains domain modules, HTTP adapters, Prisma migrations and job entry points. `packages/contracts` holds generated API types, `packages/validation` portable field parsers when shared, `packages/ui` common primitives when used by multiple surfaces, and `packages/config` tooling. Add `infra`, `scripts` and `tests` as needed. Start with one package-manager workspace and one lockfile.

API modules own their tables and application interfaces. Identity and access resolve actor, membership and location grant. Registry owns locations, people, fleet, crate identity and labels. Logistics owns shipment, custody and reconciliation. Condition and weight own measurement rules. Sync invokes the same command handlers as HTTP. Reporting reads scoped projections, while audit and outbox capture accountability and asynchronous work. Keep HTTP, storage and camera types outside domain rules.

Write authorization, invariant checks, version updates, movement, audit and outbox rows inside one transaction. Use stable lock order and bounded serialization retries where appropriate. Render labels and deliver notifications outside custody transactions. PostgreSQL remains authoritative. Client summaries and reports derive from accepted writes. [Prisma transaction guidance](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions)

The [architecture audit](ARCHITECTURE_AUDIT.md) lists proof points for concurrency, browser constraints and tenant isolation.
