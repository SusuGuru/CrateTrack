# CrateTrack

CrateTrack is a planned QR-based platform for tracking reusable agricultural crates for FarmMate, the confirmed pilot organization. A mobile PWA supports field work. A responsive desktop administration interface uses the same API and data.

**Local development and fictional-data testing authorized on 2026-12-04.** Gate 1 remains open and Gate 2 has not started. Production deployment, live FarmMate data and operational use require separate approval. The [implementation status](docs/IMPLEMENTATION_STATUS.md) tracks what is implemented and verified. The [master handoff](docs/CRATETRACK_MASTER_HANDOFF.md) records the planning baseline.

## Run and resume locally

Install Node.js 22.12 or later and PostgreSQL server tools. Open PowerShell in the extracted project root. Set `CRATETRACK_PG_BIN` to the directory containing `initdb`, `pg_ctl` and `postgres` if those commands are off PATH. The local launcher detects common Windows installations. It initializes its own password-protected cluster under `.local/postgres` on port 55432. It does not use an existing database service or its data.

```powershell
npm.cmd ci --offline=false --no-fund --no-audit
npm.cmd run local
```

Open `http://localhost:3000` in Chrome. The fictional account `admin@example.test` can use both sites. Other roles are `warehouse@example.test`, `receiver@example.test`, `driver@example.test`, and `auditor@example.test`. Their generated local password is stored in `.local/demo-access.txt`. Use fictional records only.

For a first walkthrough, open draft `SH-DEMO-100` under **Shipments**. Verify and confirm its six-crate manifest. Then open **Scan receipt**, enter `CT-DEMO-001`, review and confirm. The shipment shows one received and five outstanding. In **Inventory**, select a crate to generate a printable QR label or view its movement history.

For farmer custody, sign in as `supervisor@example.test` using the same local demo password. **Farmers** opens the field dashboard. Use **Register farmer** or open either seeded demo farmer. From the shop account, make an empty-crate shipment to Willow Farm and select **Demo Field Supervisor** as the receiving supervisor. Receive it as that supervisor before issuing crates. Scan and confirm the farmer's return, then prepare **New return to shop** for the filled crates. Use `shop-receiver@example.test` to receive the return at Cedar Warehouse. The inventory separates empty crates from filled crates awaiting shop review.

The launcher generates Prisma Client, applies committed migrations, seeds a draft and sample crates, builds the API and web app and starts both on loopback. Keep it running while using the app. Stop the app with Ctrl+C, and then run `node scripts/local.mjs --stop-db` to stop the isolated cluster. For hot reload, use `npm.cmd run local -- --dev`; verify the offline shell with the built app. For alternate ports, set `CRATETRACK_WEB_PORT`, `CRATETRACK_API_PORT` and `CRATETRACK_PG_PORT` before starting.

The first install needs registry access and Prisma's schema engine. On this Windows machine the package cache was placed on E: for space. To reuse it, append `--cache E:/CrateTrack-NpmCache` to the install command. Keep the actual `node_modules` directory on the workspace drive so Next.js can load its native compiler consistently.

## CrateTrack Demo for presentations

Run this in a separate PowerShell from the project root. The regular development app can remain running.

```powershell
npm.cmd run demo
```

Open [CrateTrack Demo](http://localhost:3100/demo) in Chrome and choose **Start demonstration**. The guide creates ten fictional crates and two fictional farmer records. It switches between seeded warehouse, supervisor, receiver and auditor roles inside the demo environment. **Presentation mode** hides the optional QR label controls and keeps the guide and final custody summary available.

Follow **Next step** through warehouse dispatch, supervisor receipt, farmer issues, farmer returns, return dispatch and warehouse receipt. Each step explains which crates to select. **Simulate scan** and **Simulate all remaining scans** record explicitly labelled demo observations. **Use camera or enter code** opens the existing scanner. Warehouse staging includes a **QR label** button to display the real label for a fictional crate. **Review** prepares the selection and **Confirm** commits the authorized handover. Use **Previous step** to review a completed stage without repeating it. Expand each crate on the final summary to see the movements recorded by the API.

Select **Reset demo**, then accept **Start a fresh ten-crate scenario**. The guide creates a new scenario and retains the previous demo records and audit history. Progress stays in the current Chrome tab across reloads. Use one active presentation tab at a time. The demo requires a connection to its local API.

The guided environment binds only to loopback. It uses web port 3100, API port 3101, PostgreSQL port 55433, a separate session cookie and runtime files under `.local/guided-demo`. The standard development database and accounts are separate. To test the guide with installed Chrome, leave the demo running and run `npm.cmd run test:demo` in a second terminal. Stop the guide with Ctrl+C and, if needed, stop its PostgreSQL cluster with `node scripts/local.mjs --guided-demo --stop-db`.

## Local build scope

- The web application uses a real API and PostgreSQL records. It supports local sign-in, location-scoped access, permanent crate records, printable QR labels, camera or manual scan capture, dispatch, pickup evidence, partial and later receipts, reconciliation, outstanding crates, case reporting and resolution, movement history, inventory and scoped summaries/audit.
- Offline capture stores observations in IndexedDB. Replay rechecks the current account/scope and deduplicates event IDs. Confirmations require a connection. Activity stores a previous attempt so a lost response can be retried with the same key. Offline cached context has a limited lifetime. Shared devices are outside this local build.
- The local dataset uses flat locations, linked eligible drivers and fictional location grants. Weight gates, repair holds, terminal loss, reopening reconciled shipments, post-dispatch custody adjustments, evidence attachments, export jobs, hierarchical grant management and production account recovery are outside this slice. Cases record driver changes or disputes without altering accepted custody. The service uses a loopback development cookie. Privileged MFA, HTTPS with secure cookies and operational security review remain prerequisites for field use.
- Test results and browser or device limitations are recorded in [implementation status](docs/IMPLEMENTATION_STATUS.md).

## Checkpoints and tests

With the local app running, open a second PowerShell in the project root.

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:browser
node scripts/checkpoint.mjs 'C:\Users\SusuGuru\Documents\ChatGPT\CrateTrack Backups' local-checkpoint
```

The browser suite uses installed Chrome. If Chrome is absent, install a compatible Playwright browser and select it in the test configuration. Test data is fictional and tests add records to the local database. Each checkpoint restores source, configuration and planning records. Unzip into a fresh directory, run `git init` if Git metadata is absent, then follow the local startup commands and inspect implementation status. An ignored `.local` directory holds credentials and runtime state and is regenerated after extraction. The checkpoint script uses an exclusive, dated filename and verifies the archive inventory.

To isolate backend testing, run `$env:CRATETRACK_API_PORT = '3002'; node scripts/local.mjs --api-only` in one PowerShell. In a second PowerShell run `$env:CRATETRACK_TEST_API = 'http://127.0.0.1:3002'; npm.cmd test`. Without that override, the integration tests use the local web application's API proxy.

| Area | Documents |
| --- | --- |
| Scope and decisions | [PRD](docs/PRD.md), [Product definition](docs/PRODUCT_DEFINITION.md), [Decisions](docs/DECISIONS.md), [Pilot readiness](docs/PILOT_READINESS.md), [Roadmap](docs/ROADMAP.md) |
| Architecture and risks | [Architecture](docs/ARCHITECTURE.md), [Architecture audit](docs/ARCHITECTURE_AUDIT.md), [Infrastructure](docs/INFRASTRUCTURE.md) |
| Data and workflows | [Database](docs/DATABASE.md), [Business rules](docs/BUSINESS_RULES.md), [State machines](docs/STATE_MACHINES.md), [API specification](docs/API_SPEC.md) |
| Experience | [UI/UX](docs/UI_UX_SPEC.md), [Design system](docs/DESIGN_SYSTEM.md), [Offline synchronization](docs/OFFLINE_SYNC.md) |
| Access and verification | [User roles](docs/USER_ROLES.md), [Security](docs/SECURITY.md), [Testing](docs/TESTING.md) |
| Pitch materials | [Brief](docs/FARMMATE_PITCH_BRIEF.md), [Deck outline](docs/FARMMATE_PITCH_DECK_OUTLINE.md), [Illustrative demo](docs/FARMMATE_PRODUCT_DEMO_SCRIPT.md), [FAQ](docs/FARMMATE_PITCH_FAQ.md) |

[Repository instructions](AGENTS.md) govern future work. Review the decision register and audit findings before approving the implementation scope.
