# b86 cloud verdict: place learners, what came after the two accepted heads (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/place-learners-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `404e3353e9` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-place-learners-r2-20261222`; push only that branch; open no pull request and comment on none; merge nothing into dev.
> Commit `docs/evidence/cloud-verify-place-learners-r2-report.json` on it. Call no MCP tool.

You are an independent, READ-ONLY verifier. Accepted: `b64d686ae3` (backend) and `8d0cddd89b` (the chain test). Judge what came since,
each with its own line in `criteria`, with file and line:
1. `0b08475c0a` (portal: the "Place learners" step): the class column and section warning left the roster screen and one pinned assertion in
   `US-96.1` changed: the cut-sections warning case is gone: say what it protected, in `removed_case_ruling`.
2. `b4f629b1e8` PRODUCT: the batch writes the same legacy audit row inside its own transaction WITHOUT importing `AuditService` (that import had
   turned the list-paging census red on `GET /enrolment-batches/:batchId/items`): is the row byte for byte what the single route writes (same
   fields, actor, transaction)? Nothing else about auditing changes; no protected identifier in a log line.
3. `302777a0c1` PRODUCT: `GET /api/v1/enrollments/batches` under `BP-LEARNER-ONBOARD-BATCH-001`: tenant from the session AND the requested school,
   which the caller's live grants must name (else 404), AND operation learner-onboard; counts carry tenant and school; names are tenant-scoped:
   can a batch creator's name from ANOTHER SCHOOL of the tenant appear?; keyset, max 100, a signed cursor bound to caller, tenant and school; each
   row only id, created at, creator display name, status, counts: no learner personal data; chain test 4 of 4 (2 fail without the school predicate).
4. `404e3353e9`: portal and a test.
5. Rate two named edges: a person with grants at two schools gets the policy read refused on the place screen; the named-permission clamp allows an
   empty window if the appointment ends at exactly 00:00 (the server refuses).
Builder's related run on `302777a0c1`: 16743 pass, 11 fail: 10 census pins for the base's two new read routes, 1 for this new list (G5.5
non-catalogued count 3071 vs 3070): the integration pins them and adds the catalogue row.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `removed_case_ruling`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
