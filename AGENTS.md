# CrateTrack repository instructions

Read the [implementation status](docs/IMPLEMENTATION_STATUS.md), [master handoff](docs/CRATETRACK_MASTER_HANDOFF.md), [decisions](docs/DECISIONS.md), and [roadmap](docs/ROADMAP.md) before changing scope. The user explicitly authorized local implementation and fictional-data testing on 2026-12-04. Pilot readiness gates remain open. Production deployment, access to live FarmMate data and operational use require separate approval.

- Inspect the workspace before editing. Preserve unrelated work and reuse existing behavior.
- Treat [business rules](docs/BUSINESS_RULES.md) and [state machines](docs/STATE_MACHINES.md) as the behavioral specification. Record approved changes in the decision register and update affected documents together.
- Use strict TypeScript and versioned PostgreSQL migrations. Put custody rules in server application/domain services. Enforce authorization, validation, idempotency and integrity at normal API entry points.
- Preserve confirmed movements and audit events. Represent corrections as new events. Keep observations separate from custody and server acceptance separate from local capture.
- Test critical behavior through the actual API with PostgreSQL, and validate mobile workflows at the specified viewports and on real devices. Report only checks actually run.
- Use realistic, synthetic development records. Keep credentials, personal data, production exports, and camera frames out of source control and logs.
- Update implementation status with artifacts, verified checks, and outstanding work before handoff.
- At completed milestones, run available tests, update implementation status and create a dated, non-overwriting source ZIP outside the project with `scripts/checkpoint.mjs`. Keep local data, secrets and generated dependencies out of backups. Record exact restart commands in the README.
