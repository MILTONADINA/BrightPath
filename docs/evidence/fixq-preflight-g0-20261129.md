# fixq preflight group G0 (2026-11-29)

Base `eedea50da1`. Source of the old verdicts: `docs/evidence/preflight-v1-rows-20261129.md` of the rows job (not in this clone). Inventory: `docs/release/V1_PREFLIGHT_EVIDENCE.md`. Result: no G0 row can be recorded MET today. Two rows got the tool their gap named; three need the owner, the staging stack or a candidate. Nothing is marked MET that was not executed.

Clause: G0.1 and G0.4 fit no existing clause precisely (nearest, `INV-VERIFY-006` exact-tree binding and `INV-VERIFY-071` content-addressed configuration). Verdict: NEW-CLAUSE. General text for the CTO: "A release candidate MUST retain a content-addressed inventory of its inputs (HEAD, tree, index hash, every agent-instruction file and every approval receipt by exact bytes), with existing worktree changes recorded apart from the change under review." No clause id was added.

## G0.1 (was PARTIAL, now PARTIAL)

Row text: "Repository, worktree, branch, HEAD, staged/unstaged/untracked inputs and applicable agent instructions are captured." Gap: no retained, content-addressed inventory.
Built, test first (the first run failed with `ERR_MODULE_NOT_FOUND`): `scripts/candidate-input-inventory.mjs`, tested by `scripts/candidate-input-inventory.test.mjs` (8 tests), registered in `scripts/ci-local-gates.sh` as `node_test_floor 'candidate input inventory' ... 8`. Covers: repository/HEAD/tree/branch/index hash (test 1), every nested AGENTS.md, CLAUDE.md, .cursorrules by hash (tests 2, 3), staged/unstaged/untracked kept apart (test 5), determinism (test 4).
Mutation: restricting the instruction filter to root-level files fails `hashes every nested AGENTS.md, CLAUDE.md and .cursorrules` (pass 7, fail 1); restored: pass 8, fail 0.
Sample capture on this branch at `d2aa583026cc68e4fe728fde2891a75d7c6d92c4`: `index_sha256` `7a0eb3e6ed7666ccb2b2f1b33d02a826d783b69799fdefd5a9debe1c6cce4f2f`, 6 instruction files, 8 receipts. This is not a candidate and is not retained as one.
Remaining, for the CTO at the release-candidate commit: `node scripts/candidate-input-inventory.mjs --base origin/main --out <retained-private-dir>/candidate-inventory.json`. New verdict: PARTIAL.

## G0.2 (NOT_MET, now NOT_MET)

Needs an owner decision; no document gives one (LB-28-HOSTING, LB-04-FIRST-SCHOOL-TOPOLOGY, OWNER-ARTIFACT-001 are OPEN; the profile is DRAFT). Not guessed. Question for the owner: host and topology. (a) Self-hosted deploy/selfhost stack: lowest recurring cost, owner operates it. (b) Managed host named in `docs/ops/LAUNCH_PACKET.md`: higher cost, less operations. (c) Staged: Vercel plus Supabase for the first school, then (a): fastest, a later migration. Also needed: the artifact/environment set and the synthetic-versus-real-data boundary. After the record, a worker reconciles the profile. New verdict: NOT_MET.

## G0.3 (PARTIAL, now PARTIAL)

Gates [6] and [15a] were PASS in the rows job; they were not re-run here (host load, and no backend change in this job). Gap needs Docker/staging: `bash scripts/run-migration-regression-gate.sh` (gate [17]) and `node scripts/canonical-backend-verification.mjs run` (gate [28]), and a host choice (G0.2) to rehearse deployment. New verdict: PARTIAL.

## G0.4 (PARTIAL, now PARTIAL)

Row text: "Existing engineer changes distinguished from this change." The inventory records `worktree` (existing changes) apart from `change_since_base` (this change); test 6 `existing worktree changes are kept apart from the change since base` proves it. The release-wide inventory must still be retained at the candidate (see G0.1). New verdict: PARTIAL.

## G0.5 (PARTIAL, now PARTIAL)

The inventory binds each receipt by exact-byte hash and Status line (test 7), so a later candidate packet can bind approvals mechanically. PROFILE-R2 is unsigned (`Status: DRAFT — NOT SIGNED`); only the owner signs it, then a worker builds the packet. New verdict: PARTIAL.

Wire-shape changes: none. No backend, portal, migration or generated file touched.
