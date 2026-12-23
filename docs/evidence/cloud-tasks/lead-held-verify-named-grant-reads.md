# b86 cloud verdict: named-grant reads, a keystone for every named permission (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/named-permissions-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `4c4af65916` (short form);
> otherwise stop and report. Judge the reads commit `7c5845f347` (built on the issue route's head `fb9cd088da`, dev `bda4527579`, and pull
> requests 993 and 994). Deliver ONE new branch `feature/cloud-verify-named-grant-reads-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-named-grant-reads-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Three reads: `GET /access/schools/:org/capabilities/catalogue`, `/grants` and
`/people`. The reader must hold a live `school_administrator` grant at that school AND be live staff there, not impersonated; no step-up for
reads; cursors are HMAC-bound to tenant, school, list and filter, never a Prisma cursor.

Each with its own line in `criteria`, with file and line:
1. Admission on the REAL guard chain with a holder who has `access_grants` rows only. Refused: a platform operator, a school administrator of a
   sibling school, another tenant's school (the builder made it answer 404, as the issue route does), an impersonated session.
2. Every query has tenant AND school predicates; `/grants` lists only named grants (`role` NULL) of THAT school; `/people` lists only people with
   a live staff role grant at that school, self left out, display name only: nothing else personal.
3. Cursors: tamper with one, replay one from another school or list: refused or empty, with no oracle. How the HMAC key is obtained: it must not
   be a hard-coded constant or a value a client can read. Say what it is BY NAME ONLY; never print a value.
4. `backend/src/auth/role-grants/school-capability.labels.ts`: the one-way test (every catalogue id has a label and a group); sample twenty
   labels against their cited spec lines: does any label promise more than the spec line gives? List each that does.
5. The catalogue file itself is untouched; the three catalogue entries are read-only and disabled for release; no shrink-only list grew; the
   G3.3 rows and the scope census are as the builder states.
6. Run the 10 route tests on the replayed chain and the type check; two mutants (the school predicate on `/grants` and on `/people`), one command
   each, restore (`git status --porcelain` empty before the report).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `labels_sampled`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a
sign-in or permission bypass, or an admitting case that does not run the real guard chain), `follow_ups`, `not_done`. A HIGH finding: commit and
push the report at once, then go on. Your final message starts with the verdict line.
