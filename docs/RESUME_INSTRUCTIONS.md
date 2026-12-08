# Resume CrateTrack

CrateTrack is a mobile-first crate tracking PWA for FarmMate, the intended single-company pilot customer. The current build runs locally against fictional records in PostgreSQL. **Stage is M1 local implementation. Site shipments and the two-farmer custody workflow have been verified locally. Pilot readiness remains at M0, with Gate 1 open and Gate 2 unstarted.** M1 local development authorization does not permit production deployment, access to live FarmMate data or operational use.

## Read before changing code

| Document | What it establishes |
| --- | --- |
| [Implementation status](IMPLEMENTATION_STATUS.md) and [README](../README.md) | Verified functionality, exact test results, runtime and limitations |
| [Product definition](PRODUCT_DEFINITION.md), [UI/UX specification](UI_UX_SPEC.md) and [user journeys](USER_JOURNEYS.md) | Mobile scan-first workflow and desktop management requirements |
| [Architecture](ARCHITECTURE.md), [database](DATABASE.md), [API specification](API_SPEC.md) and [security](SECURITY.md) | Next.js/React/TypeScript/Tailwind frontend, NestJS REST API, Prisma/PostgreSQL, location-scoped access, and data integrity |
| [Decision register](DECISIONS.md), [business rules](BUSINESS_RULES.md), [state machines](STATE_MACHINES.md) and [pilot readiness](PILOT_READINESS.md) | Approved custody rules, remaining operating decisions and readiness gates |
| [Offline synchronization](OFFLINE_SYNC.md), [roadmap](ROADMAP.md) and [testing](TESTING.md) | Local observation capture and replay, later milestones, and acceptance criteria |
| [Repository instructions](../AGENTS.md) and [master handoff](CRATETRACK_MASTER_HANDOFF.md) | Workspace rules and planning context |

## Restore and start

Use Windows PowerShell, Git, Node.js 22.12 or later with npm, PostgreSQL server binaries (verified with 18.4) and Google Chrome. Installation needs npm registry and Prisma engine access. Keep sufficient free space for dependencies and build output on the workspace drive. The app uses localhost ports 3000 (web), 3001 (API) and 55432 (its isolated PostgreSQL cluster).

Extract into a fresh folder to preserve the original workspace and all existing data. The archive contains no Git metadata; use the original workspace to retain its Git history. Runtime dependencies, database files and local credentials regenerate on first start.

```powershell
$backupFolder = 'C:\Users\SusuGuru\Documents\ChatGPT\CrateTrack Backups'
$backup = (Get-ChildItem -LiteralPath $backupFolder -Filter 'CrateTrack-*-verified.zip' |
  Sort-Object Name -Descending | Select-Object -First 1).FullName
if (-not $backup) { throw 'Locate the latest verified CrateTrack archive before restoring.' }
$restore = 'C:\Users\SusuGuru\Documents\ChatGPT\FarmMate-farmer-custody-restored'
if (Test-Path -LiteralPath $restore) { throw 'Choose a new restore directory.' }
Expand-Archive -LiteralPath $backup -DestinationPath $restore
Set-Location -LiteralPath $restore
git init
npm.cmd ci --offline=false --no-fund --no-audit
npm.cmd run local
```

In the original workspace, use the same install/start commands from its root if the app is stopped. If PostgreSQL is off PATH and the launcher does not detect it, set `$env:CRATETRACK_PG_BIN = 'E:/PostgreSQL/data/bin'` on the original machine, or use the actual directory containing `initdb.exe`, `pg_ctl.exe` and `postgres.exe`. See the [environment template](../.env.example) for optional port overrides. On the original machine, the npm command can also reuse `--cache E:/CrateTrack-NpmCache`. If the original app is already running, stop its owned processes before starting the restored copy on the same ports, or give the copy different ports. Never point the launcher at FarmMate operational data.

Open `http://localhost:3000` and sign in with `admin@example.test` using the generated password in `.local/demo-access.txt`. The fixture shipment `SH-DEMO-100` has six crates in a fresh database. Confirm dispatch, scan `CT-DEMO-001` into a receipt batch and confirm receipt. Expect one received and five outstanding. See the [README](../README.md) for the other fictional roles.

For the farmer module, use `supervisor@example.test` and `shop-receiver@example.test` with the generated local password. The launcher applies the additive farmer-custody and integrity migrations and seeds two demo farmers. Use the farmer workflow in the [README](../README.md). The earlier `CrateTrack_Backup_2026-12-04.zip` remains the pre-module baseline. The restore commands above select the latest verified archive, including the supervisor shipment layout.

Keep the launcher running and open a second PowerShell in the same project root.

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:browser
```

The launcher applies the versioned migrations, seeds fictional records and builds and starts the web and API services. The tests add fictional records to the isolated database. Stop the launcher with Ctrl+C when done. To stop its PostgreSQL cluster, use `node scripts/local.mjs --stop-db` from the same root and port configuration.

For the guided presentation, use `npm.cmd run demo` in a separate terminal and open `http://localhost:3100/demo`. Run `npm.cmd run test:demo` against that stack only. **Reset demo** starts a new fictional scenario while leaving earlier demo history in its isolated database. See the [README](../README.md#cratetrack-demo-for-presentations) for the complete walkthrough and stop command.

## Continue in this order

1. **Establish the baseline.** In the original workspace, check `git status --short --branch` and `git log -1 --oneline`. In a fresh extraction, use the restore steps above. Confirm both migrations and rerun the available checks. If anything fails, diagnose that failure first. The architecture, implementation and historical test work are already in the project.
2. **First development task after the farmer module.** Extend the lost-response Chrome regression from farmer returns to the generic site receipt screen. The farmer Chrome scenario exercises recovery of the same command from Activity. The API already covers same-key replay on both flows.
3. **Physical-device verification.** When an authorized test device and printer are available, check the Android camera, printed QR labels, home-screen install and offline/reconnect on fictional data. Record what was actually tested.
4. **Resolve before expanding scope.** Obtain confirmation of the actual roster approver and relevant policy decisions before field use or implementing dependent rules such as offline custody confirmation, weighing gates, loss write-offs, repair holds and post-dispatch adjustments. Deployment and live data require separate authorization.
5. **Preserve each milestone.** Run available tests, update [implementation status](IMPLEMENTATION_STATUS.md), and make a new, separately dated external source archive. From the project root run `node scripts/checkpoint.mjs 'C:/Users/SusuGuru/Documents/ChatGPT/CrateTrack Backups' milestone-label`. Keep previous archives.

## Preserve these decisions

- Scan observations and driver pickup acknowledgments never change custody. An authenticated, authorized origin officer verifies and confirms dispatch. An authorized destination officer confirms receipt.
- Receipt is subset-based. Outstanding crates keep prior custody and their active assignment. A crate has at most one active assignment. Keep accepted movements and audit records append-only and use the approved correction process.
- Confirm online under the local build. IndexedDB queues observations, and the API checks identity, scope and event IDs on replay. Never silently overwrite conflicting custody.
- Preserve permanent crate IDs, tenant and location-scoped backend authorization, the approved D03/D13/D16 rules and open pilot gates. Keep credentials, real FarmMate records and camera frames out of the repository, logs and backups.
