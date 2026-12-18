VERDICT: FIX — the sanitizer fix, census extension and two gate tests are sound and every check I mutated bites except one: the clause's "not preceded by a letter" rule (INV-VERIFY-182) has no test that fails when it is reverted, and the evidence file misstates a test count.

Branch `feature/b80-cloud-preflight-a-20261217` at 4eed32fb8, BASE d282045cd9 (ancestor: `git merge-base --is-ancestor` exit 0), 7 commits, 12 files, +634/-26. Verified 2026-12-18 by an independent cloud worker; every hunk read.

## Findings

1. should-fix — `backend/src/common/rich-content-allowlist.helper.ts:71` changes `ACTIVE_SCHEMES` from `\b` to `(?<![a-z])`, and INV-VERIFY-182 makes it normative ("not preceded by a letter"), but nothing proves it. My mutation M4 (put `\b` back) leaves `G3.6.rich-text-property.spec.ts` green: `Tests: 11 passed, 11 total`. The generator has no fragment that puts a digit or `_` straight before a scheme. Probe: with the branch, `0javascript:1` and `_javascript:1` come out as `01` and `_1`; with `\b` they would be returned unchanged. The comment's reason (placeholder digits) does not hold: a placeholder always ends in `\u0002`, which is a word boundary. Repair: add `0javascript:` / `_javascript:` regression anchors, or drop the rule from the clause. Low exploitability: `0javascript:` is not a valid URL scheme.
2. should-fix — `docs/evidence/preflight-v1-classification-20261217.md` G1.5 row says "(15 tests)". The real count and the gate floor are 16 (`node --test scripts/g1-5-stale-examples.test.mjs`: `# pass 16`), and the same file's Preflight A table says "floor 16".
3. note — the second-pass (idempotency) property is asserted for `in_app` only (`G3.6.rich-text-property.spec.ts:156`); `email`/`sms` are unchecked.
4. note (pre-existing, not a regression) — kept bare tags can still split a scheme in the rendered text: `java<b>script:1` (in_app) returns `java<b>script:1`, whose textContent is `javascript:1`. It is inert as markup (no attribute survives), but a renderer that linkifies text content would see it. This belongs with the open entity/renderer-contract decision the branch records (T4).
5. note (pre-existing) — ordinary prose loses text: `Your data: is ready` becomes `Your  is ready`. BASE did the same with `\b`.
6. note — the cap trim fixes a half tag (`<b`) but can still leave an unclosed kept tag (`...aaa<b>x`). That was already possible on BASE and is harmless inside a container.
7. note — the 750 ms wall-clock budget (`G3.6.rich-text-property.spec.ts:190`) could flake on a heavily loaded runner. Measured locally: 330k-char nested schemes in 2 ms, 300k tags in 27 ms.
8. Security review: no backend query or authorization path changed. The census change is test-only and widens the selection; `SchoolCapabilityGuard` 30→32 and routes 106→108 match the 2 new `TENANT_SCHOOL` entries. Scheme removal is bounded (32 linear passes, then fail-closed cut), so it adds no CWE-1333 exposure. `RICH_CONTENT_SANITIZER_VERSION` 2→3 fits the DB check (`>= 1`) and the Dart DTO (int). The checker's `git ls-files` runs without a shell and only locally.

## Commands (run in a worktree of 4eed32fb8)

- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` → `Done in 51s` (exit 0)
- `npx jest <10 specs naming rich-content-allowlist> G3.3 census, conversation-message-history, messages-sanitized-send, src/common/security-content` → `Tests: 873 passed, 873 total` (38 suites, exit 0)
- `node --test scripts/g1-5-stale-examples.test.mjs` → `# pass 16` / `# fail 0` (floor 16: equal)
- `node --test scripts/g1-2-atomic-register.test.mjs` → `# pass 3` / `# fail 0` (floor 3: equal)
- `python3 -B docs/release/g1_5_stale_examples_check.py` → `G1.5 unmarked stale examples: 0`
- `bash -n scripts/ci-local-gates.sh` → exit 0; both new or changed `node_test_floor` calls are followed by their own `[ $? -ne 0 ] && fail=1`
- `node scripts/check-spec-traceability.mjs` → `PASS` (exit 0)
- backend `tsc --noEmit -p tsconfig.json`: at `--max-old-space-size=6656` it aborted with a heap OOM (exit 134); at 12000 it gave exit 0 with no output
- `eslint` on the helper, the property spec and the census spec → exit 0
- Suppression scan of the range (eslint-disable, ts-ignore, as any, skip/only/todo, `|| true`, continue-on-error) → none added
- Removed assertions: 2. Both are re-targeted (`toBe(2)`→`toBe(3)` for the version bump).
- No baseline or floor lowered (G1.5 floor 4→16, new G1.2 floor 3). No controller or DTO changed, so OpenAPI is not affected.

## Mutation proofs (mine; each file restored by `cp` from a saved copy, `git status` clean afterwards, suites green again)

- M1 removed the post-bracket scheme passes in the helper → property spec `Tests: 5 failed, 6 passed`
- M2 removed the fail-closed cut (`return left ? text : text`) → `1 failed, 10 passed` (nested 100k test)
- M3 removed the cap's `<[^>]*$` trim → `1 failed, 10 passed`
- M4 put `ACTIVE_SCHEMES` back to `\b` → `11 passed` — SURVIVED (finding 1)
- M5 removed `SchoolCapabilityGuard` from `academic-year-create.controller.ts:29` → census `1 failed, 9 passed`
- M6 put the census selector back to `TENANT_SCHOOL_RESOURCE` only → census `2 failed, 8 passed`
- M7 removed `rpc` from the G1.5 `PAT` → `# fail 1`
- M8 forced the os.walk path (no git filter) → `# fail 1` (ignored tool-clone test)
- M9 deleted one `KNOWN_NON_ATOMIC` row → `# fail 1`
- M10 hand-edited `FIRST_SCHOOL_PORTAL_V1_AC_REGISTER.json` row 0 `activation_state` → `# fail 2`

## Collisions

INV-VERIFY-181/182/183 appear on no other `origin/feature/b80-*` branch (22 fetched) and not on `origin/feature/first-school-integration-20261215`. The range adds no new gate number (both steps sit in gate [41]). I could not confirm that 181–183 were reserved for this task: the brief branch at fetch time has no preflight-A task file.

## Not run in this environment

- The canonical Docker backend battery (`scripts/canonical-backend-verification.mjs`): Docker is not available here.
- The full `scripts/ci-local-gates.sh`.
- The coverage floor.
- The backend `npm ci --workspaces=false` install named in RULES.md exits 1 here (`Missing: readdirp@4.1.2 from lock file`), so I used the pnpm workspace install instead.
