VERDICT: ACCEPT — every picked commit of the 14 source branches is present in b655076481, every file-level difference is explained by another branch, a named union/post-integration commit or a regenerated hash, and all three special decisions check out.

Scope: integration DECISIONS only (not code quality). BRANCH feature/b80-batch-20261218 @ b655076481 (draft PR #916), BASE origin/dev @ 088aaf82bf (ancestor: yes). Verified 2026-12-18 10:33-10:40 UTC.

Method: mapped every `(cherry picked from commit X)` trailer in origin/dev..b655076481 (59 trailers) to source commits; for each branch, base = merge-base(source tip, e5971b02d7); every non-merge commit in base..tip was checked for a pick; then `git diff <tip> b655076481 -- <files base..tip changed>`. For each differing file: `git diff base tip -- f | git apply -R --check` on a b655076481 worktree (passes = the source's change is present intact); where context blocked that, I checked every source-added line is in the batch file and no source-removed line remains.

| branch | tip | commits picked | differences vs tip (and why) |
|---|---|---|---|
| hosted-project-guard | ec60851fa9 | 1/1 | spec, check-supabase-advisor.mjs, ci-local-gates.sh: other branches; source change reverse-applies |
| cloud-row-honesty | dc0ed25016 | 5/5 | none (16 files identical) |
| communication-rows | 251de9e2cb | 5/5 | none (25 files identical) |
| cloud-preflight-b | eb5efa4b2b | 9/9 | spec, ci-local-gates.sh: other branches; reverse-applies |
| dep-advisories | ebaa6f45e4 | 1/1 | spec, package.json, pnpm-lock.yaml, ci-local-gates.sh: other branches; reverse-applies |
| cloud-eslint-scripts | 9ed9baa2f4 | 2/2 | spec, package.json, pnpm-lock.yaml, governance-bootstrap test, check-supabase-advisor.mjs, gates: other branches, reverse-apply; agent-runner-permissions.json: sourceCommit/sha256 values only (regenerated, see 2) |
| setup-accept-outcomes | da283b8f0c | 4/4 | spec: reverse-applies; ci-local-gates.sh: all added lines present, none removed lines remain (context only); rebind.test.tsx: changed AFTER integration by e73d04486 (see 1) |
| cloud4-practice-fixes-repair | 413c77616c | 9/9 | practice-runbook-commands.test.mjs: union lint fix 42ef3527c (1 regex line, ESLint no-useless-escape/no-regex-spaces); gates: context only |
| cloud7-repair-ci-mirror | 2baae5eb10 | 2/2 | runner-image-gate-tools.test.mjs: lint fix 42ef3527c (1 line); workflow-guard-tests.yml, gates: context only; spec, LOCAL_ACTIONS_RUNNER.md: reverse-apply; permissions json: hashes only |
| cloud7-repair-hosted-jobs | 3e177fcd80 | 3/3 | workflow yml, spec, runner doc, governance test, gates: reverse-apply; permissions json: hashes only |
| cloud6-b5 | eb4a991bc2 | 1/1 | spec, gates: reverse-apply |
| cloud8-g16 | b79301c328 | 1/1 | none |
| cloud8-pt-p2 | fb997ffa74 | 1/1 | none |
| flutter-native-fixes | 3bf417c1b9 | 16/16 (3 via the wave-1 picks of 617022e88d/32c9c9366b/2f094c38f1) | feature57_native_rows_b_2_test.dart: other branch; reverse-applies |

No hunk was lost: zero source-added lines missing anywhere except the three intended edits named above (42ef3527c x2, e73d04486 x1) and permissions-json hash values.

Special decisions:
1. Re-picking 62885c0608 and 03e8a624b3: confirmed necessary. 5fffabce9 and d6690d0d0 (their patch equivalents) AND their reverts 6511fbb0d and 29de7ad48 are all ancestors of the wave-1 head 67f9f61569, so git cherry's "-" was wrong. All 10 portal/e2e/selfhost files that setup-accept changed equal da283b8f0c byte for byte at the wave-2 head 42ef3527c. At b655076481, 9 of 10 still match. The 10th, IdentityAcceptInvitationPage.rebind.test.tsx, equals the tip at e73d04486^. e73d04486 then changes it (+30/-3) so the MFA test expects the always-accept-after-setup contract. That is the fix for the rebind failure the wave-2 report flagged as a CTO decision. I did not judge whether the semantics are correct (out of scope).
2. docs/security/agent-runner-permissions.json: 42 path/sha256 entries, 0 mismatches against the batch files (python sha256 recompute). sourceCommit df6291d9a is in batch history. Against each of the three source tips, the only differing lines are "sha256" and "sourceCommit" values, with no structural change. `node scripts/check-agent-runner-permissions.mjs` -> exit 0, "PASS: agent/runner inventory (42 sources, 28 agents, 2 MCP declarations, 4 runners)".
3. Merge commits: 98d1032a5 (dev 088aaf82bf): its tree equals its first parent b7350083d (`git diff --quiet` exit 0), and dev 088aaf82bf's tree equals e5971b02d7, so the merge is a content no-op. b0e490401 (owner-signed ddbadb925): versus its first parent, it changes exactly one file, ADR-007-AMENDMENT-7-COHORT-CHANGE-ROUTE.draft.md (+3/-1, the Status line). `git show --cc` is empty for both merges, so neither has a hand resolution. The side branch's sign-owner-receipt.py A7 entry was already in the first parent via bbc8896c7 (the same change as ea94a0c7a). The batch keeps the first parent's newer PROFILE-R2 pin (from 1bd75e97f), which is correct.

Notes (not blocking the integration decisions):
- sign-owner-receipt.py: the A7 ITEMS entry is on the same line as the A5 entry's closing `),` (formatting only, from bbc8896c7/ea94a0c7a).
- 59 -x trailers versus the 57 picks in the reports: there are 2 extra trailers. I did not attribute them; they map to none of the 14 branches' unpicked commits.

Not checked: code quality and correctness of any picked change; tests, typecheck and gates (none run except the permissions checker); the post-integration commits a84027fca (regenerated derived files), b21b2fb0f and b65507648 (floor 32), beyond their file lists; the owner SSH signature on ddbadb925 (no allowedSignersFile here); whether source branches gained commits after the tips named in the reports (I used the current remote tips, which equal the wave-1 SHAs; for wave 2 only da283b8f0c was named in the report).
