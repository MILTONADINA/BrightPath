VERDICT: ACCEPT. The three FR-024 route guards and the generator flag refusal do what they claim, fail closed and regress nothing against BASE; I found no blocker.

Branch: feature/b80-communication-rows-20261217 at 46fdff2b7f5ea2b74ba239ba680406f5c2e35ba7, BASE c3de3d9e88 (ancestor: `git merge-base --is-ancestor` exit 0), 3 commits, 10 files, +454/-15.
Verifier: independent cloud worker, 2026-12-18. I read every hunk of `git diff c3de3d9e88..46fdff2b7`.

## What the branch does (my reading, not its commit messages)
- New `CommCapabilityRouteGuard` + `@RequireCommCapability` (comm-send-permission.guard.ts:313-356): reads the capability from route metadata, refuses when none is named, takes tenant and actor only from `request.user`/`request.tenantId` (never body), asks the same `COMM_CAPABILITY_GRANTS` source as the existing send guard (bound to DenyAll, OWNER-GRANT-001). It reads no role matrix and claims no daily slot.
- PATCH and DELETE /communication/announcements/:id now need `communication.broadcast.send` (the same capability the create route asks); PATCH /communication/messages/:id needs `communication.message.send`. Method guards run after the class-level `SupabaseGuard, RolesGuard`, so `user` and `organizationScope` are populated first.
- operation-catalogue.json: the guard is added to the three routes and the digest is updated; `--check` agrees.
- generate-operation-catalogue.mjs:600-612: an unknown flag or a bare `--out` exits 2 before anything is written.
- Census spec: every mutating handler on 9 send controllers must be capability-gated or listed with a reason.

## Findings
1. communication.controller.ts:121 (`DELETE messages/:id`), should-fix (follow-up, not a regression): sender "delete for all recipients" is a retraction, which FR-024 and the branch's own guard doc call a send step. It stays on role labels. The census lists it honestly as `OPEN ... needs a product decision` (census.spec.ts:55). Splitting sender retraction from removing the caller's own copy needs a CTO/product decision.
2. comm-send-permission.guard.ts:350, note: the grant is asked for the caller's single school from `organizationScope`, not the target announcement's school. Resource scoping is still done by the service through `authorizedRoleRows` and tenantId, the same as the create guard (line 204). Not a hole while the grant source is DenyAll. A real grant source must ask per resource.
3. fr-024-send-step-capability.census.spec.ts:37, note: `SEND_CONTROLLERS` is a hand-kept list. A new controller that uses CommSendPermissionGuard but is not listed escapes the census. A stronger class check would find controllers by their guard metadata over all modules.
4. generate-operation-catalogue.mjs:604, note: a flag given as the `--out` value is accepted as a path. `--out --check` gives STALE with exit 1 and writes nothing; `--out --out` writes a file named `--out` in the cwd. Harmless, cosmetic.
5. Behaviour, note: with DenyAll bound, every admin/principal PATCH/DELETE on announcements and every message edit now returns 403. Create was already 403, so the portal journeys were already dead, and there is no wire-shape change. Portal clients (lib/api/announcements.ts, messages.ts) only see an extra 403.
6. Hygiene: OK. No gate, floor, baseline, ratchet or spec file changed (`git diff c3de3d9e88..HEAD -- scripts/ci-local-gates.sh docs/architecture/specs .semgrep-baseline scripts/.spec-unenforced-baseline | wc -l` -> 0). No suppression added (grep exit 1). No assertion removed (count of removed expect/assert lines: 0). No god-file cap exceeded (announcements controller 150, communication.controller 143). No clause id added, so no collisions. No other origin/feature/b80-* branch touches these files (three-dot name-only diff: none).

## Commands run (last line)
- jest, the branch's new specs + communication.controller + announcements + comm-send-permission: `Tests: 130 passed, 130 total` (exit 0)
- jest, every backend spec naming a changed file (communication, notifications, hod, release-*, census suites, 15 paths): `Tests: 6452 passed, 6452 total`, 419 suites (exit 0)
- `node --test scripts/operation-catalogue.test.mjs`: `# pass 24 # fail 0` (exit 0)
- `node --test scripts/backend-build-receipt.test.mjs`: pass 27 fail 0. `checker-removal-wiring`: pass 45 fail 0. `edge-control-plane-rows`: pass 18 fail 0 (after a local origin/dev ref). `backend-build-catalogue`: pass 12 fail 0 (after `npm run build`, which passed with exit 0)
- `node scripts/generate-operation-catalogue.mjs --check`: `sha256:026a541a... count=3324 unclassified=67 check` (exit 0)
- `cd backend && tsc --noEmit -p tsconfig.json` (12000 MB heap): exit 0, no output
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`
- `check-openapi-breaking.mjs --selftest && check-openapi-breaking.mjs`: `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`
- `bash -n scripts/ci-local-gates.sh`: exit 0. `node scripts/check-spec-traceability.mjs`: `PASS` (exit 0)

## My mutation proofs (each restored by copying the saved file back; after restore: 16/16 and 24/24 pass, `git diff --quiet` exit 0)
- M1 remove `@UseGuards(CommCapabilityRouteGuard)` from PATCH announcements -> `Tests: 3 failed, 13 passed`
- M2 guard `if (!capability) return true` -> `Tests: 1 failed, 15 passed` (wiring-defect test)
- M3 remove `@RequireCommCapability('communication.message.send')` -> `Tests: 3 failed, 13 passed` (census + message-edit test)
- M4 guard reads `request.body.tenant_id` first -> `Tests: 1 failed, 15 passed` (body-identity test)
- M5 delete the generator's unknown-flag block -> `node --test` the unknown-flag test: `# pass 0 # fail 1`

## Could not run / environment anomalies
- `cd backend && npm ci --workspaces=false ...` fails at BASE as well: `Missing: readdirp@4.1.2 from lock file` (backend/package-lock.json is out of step with package.json; the branch does not touch either). I used root `pnpm install --frozen-lockfile`, which exited 0.
- The documented typecheck heap (6656 MB) aborted with a JS heap OOM here; 12000 MB passed.
- edge-control-plane-rows needs `origin/dev` locally; a fresh single-branch fetch lacks it.
- Not run: full `scripts/ci-local-gates.sh`, the canonical Docker backend battery (no Docker daemon), portal/e2e suites (no portal file changed).
