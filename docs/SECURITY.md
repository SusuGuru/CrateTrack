# Security architecture

## Identity and access

- Use Argon2id for local passwords with tuned work factors, one-time recovery tokens stored hashed, and throttled login and recovery. Require MFA for privileged roles before production. Define recovery and initial administrator bootstrap during M1.
- Generate high-entropy opaque session IDs. Store only token hashes server-side. Use a host-only `__Host-` cookie with Secure, HttpOnly, Path=/ and SameSite=Lax. Rotate on login and privilege change. Set idle and absolute expiry. Revoke on logout, password reset or account deactivation and recheck membership and location grants on every request.
- Verify Origin for state-changing routes and require a session-bound CSRF token for authenticated mutations. Restrict browser access to the same origin. Use strict security headers including CSP, framing protection, HSTS on production HTTPS, and camera restricted to the app origin.
- Resolve organization and privileges server-side. Enforce default-deny checks in command and query services, including workers, exports, attachment downloads and replay. Use composite tenant relationships and test direct ID access and lists. Evaluate PostgreSQL RLS before any multi-company rollout, including policy context through pooled connections and workers.

## Data, abuse prevention and accountability

- Rate limit credential routes by account and network signals. Bound operational batches and upload sizes. Apply tenant-aware limits to labels, reports and exports so normal scanning remains usable.
- Treat QR tokens as public asset identifiers. A valid code grants no access. Do not log raw QR tokens, passwords, cookies, CSRF values or sensitive attachment URLs. Use structured correlation identifiers and redacted change summaries.
- Append movement and audit records with actor, scope, timestamp, change and reason. Write audited operational actions with the mutation transaction. Log authentication and permission events without exposing sensitive data. Protect reads and restrict history modification at the database privilege layer.
- Use least-privilege IAM, encrypted databases and buckets, and a managed secrets store. Keep secrets out of images, files, frontend bundles and deployment logs.
- Use private quarantine for uploads, presigned short-lived upload grants constrained to a generated key and size, server-side metadata and type checks, malware scanning and controlled promotion. Authorize access to every download. Keep exports private with expiry and recheck grants before granting access.
- Minimize offline payloads and expire cached access. Sign-out and revocation must prevent future access and replay once the device reconnects. Browser storage on a disconnected device needs device access controls and a bounded offline window. Confirm the shared-device policy before pilot.

Release reviews cover scoped access, session expiry and revocation, CSRF, concurrent writes, replay, export/download authorization and retention. See [Testing](TESTING.md).
