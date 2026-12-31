## STEP-UP DIALOG (CTO, 12-31)
That SECURITY.STEP_UP.REQUIRED opens no dialog in the portal is fixed by feature/build-lms-second-factor-20261231. Do not repair it, do not add a purpose: write "waits for the second-factor lane" and count the item finished apart from it.

## STORED GRANTS WITH mfa REQUIRED (CTO, 12-31)
A school capability with mfa REQUIRED refuses for ever when its stored-grant reader does not pass the session's proven factor. The shared readers (placement, counselling, communication, alumni, LMS keys, assignment publish) are fixed on the Mac (feature/build-lms-second-factor-20261231): DO NOT edit them. A new reader of your own passes the factor and tests both sides (without: step-up refusal; with: admitted). Verifier: check it for every door.

## NEVER TOUCHED (CTO, 12-31; no brief may ask it, whatever its wording)
apps/portal/src/release/enabled-screens.ts, a release profile, the requirement register, docs/product/receipts.

## NOT FINAL ON AN EMPTY GRANT MAP (CTO, 12-31)
A piece is never FINAL while its route hangs on an empty grant map (backend/src/common/capabilities). The verifier NAMES the door that admits a real holder (file:line); none = FIX.

## TWO-PERSON ACTS: WHAT WAS REVIEWED IS WHAT IS APPLIED (CTO, 12-31; builders do it, EVERY verifier checks it)
Consent sending, price list, commercial offer, J135, J136, J160, moderation, facilities, P5-40, alumni, and any other draft-and-approve pair:
1. The approve request carries the version the approver reviewed; if the draft changed since, 409, compared under the approval's lock.
2. The summary shown is built with the same predicate that applies it, cleared and zero values included.
3. Everyone who edited a draft is an author and cannot approve it.
4. Existing drafts get their author in the migration.
Verifier: report each of the four per act, with file:line; a miss is a FIX.

## FIRST PLACE TO LOOK: DEFAULTS (CTO, 12-31)
Before anything you would ask: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/defaults-cloud-1231.md`. NO SESSION STOPS TO ASK. No default there: refuse by default in the code, write PROVISIONAL, go on, list it in the report. Never end a turn with a question.

## VERIFIERS: LISTS
For every list on a screen name the PRODUCT ROUTE that writes its rows. None = the piece is not usable: say so.

## BRANCH FROM NEWEST DEV, ONE ITEM (all new sessions and finishes)
Your branch starts from the newest origin/dev (d66c5ee934 or later) and contains only the item's own files. If your brief's base is an old lane branch, your LAST step is to lift your item onto newest dev (cherry-pick or copy of its own files), with migration numbers only as given in your brief, exact lists and the admission census green there, pushed as `<your deliver branch>-on-dev`. The verdict is given on THAT head; name it in your report. This wins over the base and deliver lines of a brief.

## STEP-UP AND IDEMPOTENCY (builders and verifiers)
A step-up refusal thrown inside a handler makes the global IdempotencyInterceptor mark the Idempotency-Key INDETERMINATE; the retry with the same intent after the step-up then answers 409 and the act never happens. Right: check the elevation BEFORE every write and throw a refusal carrying provenNoEffect (only where nothing was written); the dialog also understands MFA_REQUIRED. One test per screen with a step-up, over the real interceptor and the real global guards: stale elevation refused, step up, retry, done exactly once. Verifiers check this on every act with a step-up.

## NEW PLATFORM OPERATOR ROWS
Every new platform operator catalogue row that no release may run yet has `deny_only: true`, or the merge stops at the production-mode admission census.

## WHO WRITES THE LIST
For every list and picker, name WHO writes the table it reads and by which screen or signed act. No writer means not finished. Builders put it in the report; verifiers check it.

## NO ROUTE TWICE
After a merge of dev, no route and no catalogue_operation_id may stand twice in release-catalogue.entries.ts and the files it imports; keep dev's row.

## MIGRATION NUMBERS
No session picks a migration number itself. It gets them in its brief, or asks for them in its report (`migration_numbers_needed`).

# Rules for every b86 cloud builder

## DEV'S MIGRATIONS ARE UNTOUCHABLE (CTO 2026-12-31 03:50; wins over every brief)
A merge can silently EDIT a migration dev already has (rename detection pairs it with a branch's older copy). After EVERY merge run
`git diff --no-renames origin/dev HEAD -- supabase/migrations`: it may show new files and comment lines only. A changed file of dev goes back to dev's bytes;
the difference becomes a new migration (report `migration_numbers_needed` if you have no number).

## SECRET-SCAN HISTORY (CTO 2026-12-31 02:55; wins over every brief)
Never merge, base on or cherry-pick from a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5
(`git merge-base --is-ancestor <commit> <head>`). That includes feature/q-integration-8ac-20261230, -8ac2-20261231, -8d-20261229 (c7ce4ef7a5) and the
sign-up, billing-finish, two-school and price-list-binding branches. Use origin/feature/q-integration-8ac3-20261231 (d06e85d2846c), which holds that work clean.
If you must take something else from such a branch: apply its content as ordinary new commits with the flagged test value replaced by one built like
'x'.repeat(40). Before every push of a joined head run `gitleaks git --log-opts=origin/dev..HEAD`; push it only if it exits 0.

## DEV HEAD (CTO 2026-12-31 02:53; wins over older shas)
`origin/dev` is e2c85bb4437ae2602a137b62fdc034c4d47f95f4. New work starts from it. A running branch merges it once, at its join, not in between.

## RESTART 2026-12-29 (read first; where anything below or in a brief differs, this section wins)

- Every session is Sonnet 5.6 at MEDIUM effort.
- MIGRATION NUMBERS: there are no reserved blocks. Never pick one; use only numbers your brief gives (issued at the piece's final join). Without one, name a new migration with any provisional version and SAY SO in your report: it is renamed at the final join.
- A piece that adds a migration, a route or a money column also runs, on its final head, and pastes their last lines: gate `[72]` persistence contract, `node scripts/check-migration-rls.mjs`, `node scripts/check-restore-note-dependencies.mjs`, the release catalogue check and the wire-contract check.
- A repair never widens who is admitted anywhere (no new holder, role or route): if it wants to, stop that part and write `QUESTION:`.
- NEVER pick or write a new INV clause id yourself: use the id your brief gives. If it gives none, write `clause id needed` with the file in your report, finish the rest and stop that part.
- `dev` is `76dd5762a5` (2:31 PM CST; `663dc5a435` before that). Fetch and use the current head. This replaces every older "current dev head" below. A brief that pins its own base branch and head keeps them.
- The repository is PUBLIC: no secret, key, token, password, personal data or `.env` content goes into any commit, report or log.
- CI runs on GitHub-hosted runners.
- A session may have been cut off on 12-23. If your deliver branch already exists on origin, fetch it, read its report and CONTINUE it
  instead of starting over. Never amend, rebase or force-push it.
- The report format is unchanged.
- MIGRATION NUMBERS (CTO): ask main for migration version numbers before naming or renaming a migration; never pick your own. A cloud session
  gets its number in its brief. With none there: do the rest, add no migration file, and report `migration_numbers_needed` with the count.
- `git switch -c <branch>` on a CLEAN tree is right: the guard refuses `git checkout` because that one command can also throw away work.
- Never `git switch` with `--discard-changes` or `-f`, no `git restore`, no `reset --hard`, no stash; on a tree that is not clean, commit first.
- If the guard refuses anything ELSE, stop and report the exact refusal: never try another spelling of a refused command.

These rules apply to every brief in this folder (`lead-*.md` and `b86-cloud-*.md`). All cloud agents run on Sonnet 5.6 at medium effort.

Read `CLAUDE.md` in the repository first, then this file, then your brief. Where your brief is narrower, the brief wins. A brief marked HELD is not to be worked on.

The briefs live on the branch `chore/b86-cloud-briefs-20261222`, not on the base branch. Read them with `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/<file>`; never merge that branch.

## MENU ENTRIES FOR NAMED SCHOOL GRANTS (CTO, 2026-12-30; wins over any report or older text that says otherwise)
`GET /me/capabilities` DOES emit named school grants on dev: `backend/src/ux-journeys/staging-release-catalogue.adapter.ts` publishes every id of
`SCHOOL_CAPABILITIES` and `grantedOperations` adds `capabilitiesVisibleAt(...)` at the acting school (feature 41 FR-009a); the verified adapter does the same for
ids whose row is on the surface. A screen whose route is admitted by a named school capability therefore needs only: the id in
`backend/src/auth/role-grants/school-capability.catalogue.ts`, one line in the portal's `navOperationBindings.ts`, and its entry in `nav-bound-screens.ts`,
with a test that a stored holder sees the entry and a person without the grant does not. No screen waits for J063. Never hand in a named-grant screen
without its menu entry. A binding or census test that fails on the new line: read what it pins and add your line the way it asks; never weaken it.

## OWNER ORDER 05:45 CST 2026-12-23 (read first; it wins over everything below and over any older text in a brief)

Verbatim: "can you just focus on building and mergin. not doing any other sort of tests.. just do the tests that are in the spec not any other."

- BUILDER: build the piece and run ONLY the tests its spec names (the tests of its acceptance criteria), each as one test
  file. No related-test sweeps, no mutants or probes, no whole suites, no gate sections, no "same shape elsewhere" sweeps,
  no extra scans, no Docker or browser sections.
- What still happens: the surface you changed must compile (its type check), and before a push both
  `python3 scripts/code-quality-subgates.py unbounded-queries` and `python3 scripts/code-quality-subgates.py god-files`
  exit 0.
- REPAIR: fix the listed findings and rerun only the tests of those findings.
- VERIFIER (only for money, sign-in, permission and tenant-scope code): judge the diff against the spec and run the spec
  tests. No test campaign of your own.
- A red you already hold is not passed on: fix its cause, rerun that one test. A problem outside your piece: one line in
  the report, and carry on.
- A question you would stop on: take the safest default, mark it PROVISIONAL in the piece's spec file and list it under `owner_questions`. See PROTECTED PATHS.
- PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
- GRANT SOURCES (CTO, PROVISIONAL model): a module capability is held only through a named school grant issued by the school administrator.
  A piece that needs a grant source binds to the shared reader of `origin/feature/shared-capability-grant-reader-20261223` (b729ca2410), never to a
  role default and never to a store of its own; if that cannot serve it, report the binding you lack as `missing_bindings`.
- Do not build round the release fences: the tertiary family is admitted only by the Mac's piece (a runtime not marked release-restricted), and an
  operation citing an unregistered requirement id belongs on the pending-registration list in the entries rule test (built on the Mac).
- MIGRATIONS (CTO 07:1x): If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.
- Report short: head, the spec tests with their last lines, the two check lines, what is not done. No gate state is needed.

## THE BAR: SIX POINTS (CTO, 2026-12-23; binding for every brief and verdict, replaces any four-point bar)

An item is finished only when all six hold. A verdict or report says, per item, which points hold.
1. A test through the REAL route or the routed screen.
2. The backend binding admits a STORED holder in real wiring (a source that refuses everyone, a faked port or a stubbed guard fails it).
3. Every capability id a screen asks for is a `BP-*` id the real `GET /me/capabilities` emits.
4. The stored record that admits the caller is written by a designed chain through product routes (the grant store for an
   operator-provisioned school; role labels are written only for a self-signed-up founder, and self sign-up is off on dev).
   A test that seeds a label or a grant no product route writes proves nothing.
5. The screen has a WAY IN that the product shows the person: a menu or sidebar entry, a link from a mounted screen, or a command
   palette command. A hand-typed address or a hand-carried id does not count. EVERY NEW SCREEN SHIPS WITH ITS ENTRY, gated on a
   `BP-*` capability id, in the same piece.
6. The record the act needs can be produced through the product by someone on the same chain.

CURRENT DEV HEAD (CTO, 2026-12-23): `082bf788e1`. Where a brief says base `dev` and names an older head, use the current dev head and say which.

## THE ADMITTING CASE (CTO, 2026-12-23; binding for every build and every verdict)

A person on the operator chain has ONLY `access_grants` rows, never a `user_roles` row. The admitting case must run the REAL guard chain
with a grant-only holder. ALLOWED: stubbing `SupabaseGuard` ONLY to supply the session (who is signed in), because a test cannot call the
identity provider. NOT ALLOWED (in a verdict it is a FIX): overriding `RolesGuard`, a capability guard or any other authorization guard;
calling the controller directly; seeding a `user_roles` row for the admitted holder. Look also for service-level lookups that decide from
label rows.

## THREE RATCHETS BEFORE "BUILT" OR "JOINED" (CTO, 2026-12-23; binding for every builder and joiner)

Before you report a head as built or joined, merge current `origin/dev` into it and run sections `[36]`, `[43]` and `[44]` of
`scripts/ci-local-gates.sh` (read the script for each section's own commands and run exactly those; never edit a gate script or a baseline) and
both required-check scripts. They take under a minute. Report each one's last line. A verdict treats a red one as a FIX.

## PROVISIONAL CATALOGUE ROWS (CTO, 2026-12-23; binding for every builder and verdict)

A catalogue row has no state: "DISABLED" is only a comment, and the practice and hosted release-root selectors take any row whose requirement is
on list A. The only mechanism all selectors honour is a requirement on NO list. A provisional row must cite a pending id on the
pending-registration list (refused in a release-restricted runtime, both directions tested). A new row that cites a list-A requirement while its
comment says DISABLED or PENDING is a FIX.

## Delivery
- Start from `chore/b85-cloud-base-20261222`. Run `git log -1 --format=%H` and check it starts with `584e3b74ee`. If not, stop and report.
- Cut ONE new branch with the name in your brief. Push only that branch.
- Never push to dev, main or the base branch. Open no pull request. Merge nothing.
- Commit small, with clear messages and no attribution lines. Never amend, rebase, reset, force-push or use `--no-verify`.

## Order of work (spec first)
1. Spec: read the clause or requirement your brief names. Where the brief says "write first", write it in the named file before anything else.
2. Test: for each acceptance criterion write the test, run it, and keep the failing output line.
3. Code: write the smallest change that makes it pass, then run it again and keep the passing line.
- A test that passes before the code proves nothing: fix the test. A test that fails to load or compile is not a failing test.
- An existing test that asserts the defect (for example "returns null on error", or one that calls a function you were told to remove) is updated to assert the correct behaviour, never deleted without a replacement. List each such change in your report with the old and new assertion.

## Existing tests
- An existing test file that imports a file you changed, and fails only because it asserted the old behaviour, may be updated even if your lane does not list it. Report it under `changed_assertions`. Never touch a test listed in another brief's lane, and never edit a test whose hash is pinned (a gate or the test's own header says so): report it instead. The backend brief forbids editing any existing spec.

## Commands
- One plain command per step. No dense shell expansions, loops or chains.
- Install once: `CI=true pnpm install --frozen-lockfile --prefer-offline`.
- Run only the tests your spec names, one file per command:
  - portal: `pnpm --filter @brightpath/portal exec vitest run <path from apps/portal> --no-coverage --maxWorkers=2`
  - backend: `pnpm --filter backend exec jest <path from backend> --maxWorkers=2`
- Type check the package you changed, once, at the end. Portal: `pnpm --filter @brightpath/portal typecheck` (a ratchet: your change must add no diagnostic). Backend: `pnpm --filter backend exec tsc --noEmit --incremental false` (set `NODE_OPTIONS=--max-old-space-size=8192` if it runs out of memory).
- If a command fails on the untouched base, say so in the report with its last line and go on.

## Product rules
- The portal calls only operations published in `backend/openapi.json`, through the existing generated client and API wrappers. Never hand-write a request to a path that file does not publish.
- A failed read is never shown as empty, zero, "not configured" or "not set up" (INV-TRUTH-001). Standard copy: "Could not load. Try again." with a retry. A function that the school's release does not offer shows: "This is not available in your school's release."
- Where a reader must still return `null` for "there is none", read how the backend handler says so (200 with null, or 404) and cite that file and line in your report.
- Backend queries carry the tenant predicate, and the school or resource predicate where one applies.
- Nothing is enabled or admitted: no operation catalogue, release profile, capability, role or feature-flag change.
- Portal: MUI v7 only, `sx` or `styled()`. Status is text plus icon, never colour alone. Errors are announced (`role="alert"`). Touch targets at least 48 px on new controls.
- File size: portal files under 300 lines; backend services under 200 and controllers under 150. Over the cap, move code to a new helper file inside your lane.

## Must not
- No `.env` files, secrets or real credentials; no Docker; no network call to a hosted database or deployment.
- No change to any pin, baseline, floor, generated file (`backend/openapi.json`, `packages/**`, operation catalogue), script, workflow or inventory.
- No `as any`, `as unknown as`, `eslint-disable`, `@ts-ignore`, `skip`, `only` or `todo`.
- No file outside your lane. If the change needs one, do not edit it: name the file, line and exact change in the report.

## Never stop to ask (supervisor's standing answer, 2026-12-23; binding, overrides any brief)

Do not end your turn with a question, and do not wait for an answer: nobody is watching this session.
- Work outside your lane: product code and tests, YES, as its own commit, named in the report.
- Gate files, baselines, pins, generated inventories and invariant specs: NO. List each as a join step and finish.
- A money rule or an owner question: take the safest default (the one that moves no money, admits nobody and can be changed
  later), write it in the report under `owner_questions` with the default you took, and carry on.
- A moved base head in a verification: if only documents differ from the pinned head, judge the current head and say so.
  If product code differs, write that in your report, commit and push it, and end.

## Before your last push (CTO, 2026-12-23)

Run `python3 scripts/code-quality-subgates.py unbounded-queries` and `python3 scripts/code-quality-subgates.py god-files`.
Both must exit 0 (they are required checks and also scan `.spec-helper.ts` files). Put both last lines in your report.

## No MCP tools or connectors (binding for every session, CTO 2026-12-23)
- Call no MCP tool and no connector, documentation lookups included. Nobody answers an approval prompt in a cloud session, so one such call stops the session for good.
- Read documentation only from the repository and from `node_modules`.
- If you need something you cannot get that way, write it in your report and stop.

## Design choices
When your brief leaves a design choice open, take the option the spec supports, record the choice and its reason in your report (`design_choices`) and go on. Stop only for a choice that changes stored rows (moves, rewrites, backfills or deletes existing data) or changes a money rule. An additive migration with no change to existing rows is not a reason to stop: write it in your own timestamp block and list it.

## When blocked
Stop that criterion, write why in the report (with the command and its last line), and go on with the next. Never weaken a test or a check to get past a block. Report PARTIAL when any criterion is open.

## Report
Commit the JSON file your brief names, on your branch:

```json
{
  "verdict": "DONE or PARTIAL",
  "spec_map": [
    { "criterion": "AC1", "clause": "...", "test": "file and test name", "red": "failing line before the code", "green": "passing line after", "code": "file:line" }
  ],
  "changed_assertions": [],
  "commits": [],
  "owner_must_add": [],
  "not_done": []
}
```

## Whole folders, verdict first (CTO, 2026-12-29 19:10 CST; overrides earlier text where they differ)
- Before your final line run the WHOLE jest (or vitest) folder of every folder your diff touches, and the repo-contract tests that read those
  folders, not only the specs you wrote; a changed component runs every spec that renders it. Paste the counts beside a run on the base.
- Verdict first: do not merge `origin/dev` again just to be current. A join is a separate later step, ordered by the CTO.

## Admitting case until staff admission is on dev (CTO, 2026-12-29 19:20 CST)
Dev does not yet admit a holder of only a stored grant (that arrives with staff admission): do not fake it with a seeded role label and call it
admission; a seeded role-label case is NAMED as a role-label case, and the grant-only case is listed under `not_done` as "waits for staff
admission on dev".

## Catalogue rows (CTO, 2026-12-29)
CATALOGUE ROW FOR A NEW OPERATION (CTO ruling, ledger BM-242): never cite a list-A requirement (that grows a release list: the practice release root and the hosted allowlist would select the operation). Cite a NEW pending requirement id of its own, minted by you in the repository's id form (domain, verb, number; one criterion id with it), checked to be unused anywhere, added to PENDING_REGISTRATION (release-list-cites-registered-rows) with its reason, "Ledger BM-242", the verifier's report file and the words "supervisor ruling 2026-12-23, owner confirms before main". It is on no release list; in a release-restricted runtime the route answers its not-enabled refusal, pinned by a test; the pinned selected ids of release-root-selected-ids stay byte-identical to dev; no agent edits the requirement register. An operation that today has NO catalogue row gets one the same way, disabled.
