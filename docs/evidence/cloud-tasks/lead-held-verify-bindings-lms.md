# b86 cloud verdict: LMS bindings 2, delta on an accepted head (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/bindings-lms-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `089d2840d3` (short form);
> otherwise stop and report. A Mac verifier ACCEPTED `cdce316740`: judge ONLY `git diff cdce316740..089d2840d3`. Deliver ONE new branch
> `feature/cloud-verify-bindings-lms-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-bindings-lms-report.json`; push only
> that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Each with its own line in `criteria`, with file and line:

1. An impersonated session is now refused on attempt create, withdraw AND submit (submit was open on dev before). The withdraw refusal was
   never seen red: make it red yourself by removing the check in the working tree, one command, then restore.
2. The quiz model port takes the school first: "an absent quiz and a quiz you do not hold now answer alike". Confirm there is no existence
   oracle either way (status, error code, message and timing of the reads).
3. `lms.quiz.author` is bound to the shared reader. The builder's own design choice, which needs your judgement: the creator's "assignment
   version" is bound as the epoch seconds of the latest update to their live teaching assignment, because without it nobody can draft. Is
   that a sound stand-in for a version (two updates within one second; an assignment that ended; clock skew; can a person with no live
   assignment draft), or should it refuse? Say which, in `assignment_version_ruling`.
4. The learner relationship version and the key capabilities stay refused.

By design six "admits" tests are red on the committed head (the capability catalogue ships empty on the reader branch): prove them with the
ids added in `backend/src/auth/role-grants/school-capability.catalogue.ts` in the working tree only, then restore (`git status --porcelain`
empty before you write the report). Never commit a working-tree edit. Run the piece's spec tests only.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `assignment_version_ruling`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
