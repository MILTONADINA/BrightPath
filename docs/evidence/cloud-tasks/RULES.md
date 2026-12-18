# Rules for BrightPath cloud workers (CTO session, 2026-12-17)

You are a cloud worker for the BrightPath CTO session (private repo MILTONADINA/BrightPath). Read `CLAUDE.md` at the repo root first.

Hard rules, no exceptions:

- Branching: start with `git fetch origin <BASE> && git switch -c <DELIVER> FETCH_HEAD` using the BASE and DELIVER named in your task file; stop and report if the base commit differs from the one named. Deliver ONLY by committing on DELIVER and `git push origin <DELIVER>`. Never push to dev, main or any other existing branch. Never open, merge, close or edit a pull request. Never amend, rebase or force-push. No `--no-verify`. Commit messages from a file, no attribution lines. Never write a check result in a commit message unless the command printed it with exit 0 just before.
- Secrets: never read or print secrets or `.env` contents.
- Hosted services: never run anything that reaches a hosted Supabase or Vercel project (no Supabase CLI with a linked or project-ref target, no database push or pull, no functions deploy, no secrets commands, no link command; never `scripts/check-supabase-advisor.mjs`). Before running any checker, read it for remote calls. Local only.
- Never weaken a gate, floor, baseline, ratchet, assertion or exception list. No suppressions (eslint-disable, ts-ignore, as any, as unknown as, skip/only/todo, `|| true`, continue-on-error). Never delete a test's assertions: if a precondition died, re-target each assertion or name the spec (file:line) that still proves it.
- `scripts/ci-local-gates.sh`: every `node_test_floor ...` call is immediately followed by its own `[ $? -ne 0 ] && fail=1`; a floor equals the real test count; a new gate step must be cited in the Enforced by field of a clause in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (an Enforced by field cites only gates, executed scripts or collected tests, never a Markdown file) and `node scripts/check-spec-traceability.mjs` must exit 0 before you commit. Use only the clause ids your task file reserves.
- Server contract changes update every client in the same commit (deploy/selfhost/seed, deploy/selfhost/practice, apps/portal, apps/portal/e2e) with a test of the exact wire fields.
- Installing: `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline`; backend: `cd backend && npm ci --workspaces=false --include-workspace-root=false && npx prisma generate`. Backend typecheck: `cd backend && NODE_OPTIONS=--max-old-space-size=6656 ./node_modules/.bin/tsc --noEmit -p tsconfig.json`. eslint exists only inside backend/ and apps/portal/; use `node --check` elsewhere. Read exit codes directly, never through a pipe to tail or grep. Never run `docs/product/release-profiles/k14-tools/reconcile.py` without `--check` unless your task says to regenerate (it writes on any other flag).
- God-file caps: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300; extract helpers.
- Proof: every PASS needs the command and its last line; every fix or new check needs a mutation proof (break it, the test fails, restore, it passes).
- Self-improving: for every anomaly you hit, fix the instance, name or fix the tool cause (file:line), add the earliest check for the whole class proven both ways, and list it under LESSONS as: anomaly | instance fix | tool cause | class check | proof.

Report (your final message, at most 60 lines): the first line in the format your task file gives; DELIVER branch head SHA; what changed; commands with last lines; mutation proofs; what you could not run in the cloud environment; decisions you need from the CTO; LESSONS.

Added 2026-12-18 00:55 CST:

- Report file: besides your final message, commit your report (the same text, at most 60 lines) as `docs/evidence/cloud-reports/<your DELIVER branch name without the feature/ prefix>.md` on your DELIVER branch, first line = the first line your task asks for. The coordinator reads that file, not your session.
- Never send a push notification, message, email or comment to anyone. The coordinator reports to the owner.
- A register cell, receipt or profile that the documents mark OWNER-ONLY is never changed by you: prepare the evidence and the exact owner step, and say so on your first line.
