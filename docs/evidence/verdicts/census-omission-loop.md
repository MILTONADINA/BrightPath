VERDICT: ACCEPT. All 62 first-release BUSINESS_HTTP operations come from the catalogue and are each refused before the handler when the signed profile omits them; my own gate mutation fails the loop and names all 62.

Branch under review: feature/b80-cloud9-census-omission-loop-b-20261218 @ 8deaa0b52 (one commit). BASE 3cb2ce2e9d is an ancestor (`git merge-base --is-ancestor` exit 0).
Diff: 3 files: backend/src/release-authority/production-mode-admission-census.spec.ts (+176/-29), PLATFORM_INVARIANTS_SPEC.md (+55, INV-AUTHZ-341/342), the worker's cloud report (+54). No product, gate, floor or baseline file changed.

Findings
1. Population is derived, not hand-written (spec.ts firstReleaseBusiness(), ~L559): the entries are those in RELEASE_CATALOGUE_ENTRIES with firstRelease(entry)
   (List A of FIRST_SCHOOL_PORTAL_V1.md, read at test time) && operation_class === 'BUSINESS_HTTP'. Any new catalogued List-A business operation joins the loop
   with no test edit. The test also asserts that the population equals the committed census JSON rows (first_release, BUSINESS_HTTP, BFF_SESSION), so a
   new operation also needs the census regenerated. The existing matrix test already requires that, so this coupling is consistent and not a gap.
   Committed census count: ('BUSINESS_HTTP','BFF_SESSION') = 62, which matches the claim. severity: note.
2. "Handler never called on refusal": the handler is observed through the `domainResult` global interceptor, a double that stands in for the
   controller method (the real method never runs in this suite). The refusals come from ReleaseAdmissionGuard/ReleaseOperationGuard (APP_GUARD),
   and guards run before interceptors. So reached=false is a sound "not reached" observation. For each operation the loop proves three things under the
   same profile set: the operation is admitted (2xx, reached) with it included; it is refused (reached=false, 503 RELEASE_AUTHORITY_UNAVAILABLE,
   gate deny reason NOT_ENABLED) with it omitted; and a witness operation is still admitted. Exact controller.handler matching rules out a shadowed route. severity: note.
3. Scope is narrower than "every first-release operation": the 7 AUTHENTICATION_BFF operations and the 1 RELEASE_CONTROL first-release operation
   (census rows) are outside the loop, and only BFF_SESSION is looped (BEARER is refused by design for V1 user operations, INV-SEC-077).
   The clause text says "business", so the clause and the test agree. Omission refusal for auth BFF and release-control is a follow-up if the CTO wants the whole class. severity: note.
4. The witness is nearly always the same operation (the first population entry not in the omission closure). That is enough to show the profile was not
   rejected wholesale, but it is not varied. severity: note.
5. Six spec type errors exist under a spec-only tsc (L319, L344, L362, L1003-1007). The same six exist at BASE (L318/343/361/856-860), so they are pre-existing
   and the branch adds none. backend tsconfig.json excludes **/*.spec.ts, so no gate sees them. severity: note (pre-existing).

Commands (last lines)
- (backend) pnpm exec jest src/release-authority/production-mode-admission-census.spec.ts --maxWorkers=3, twice (before the mutations and after restoring): exit 0,
  "OMISSION_LOOP operations=62 refused_when_omitted=62 leaks=none", "Tests: 3 passed, 3 total"
- (backend) pnpm exec eslint --max-warnings 0 <spec>: exit 0
- node scripts/check-spec-traceability.mjs: exit 0, "PASS" (I read it for remote calls first: none)
- bash -n scripts/ci-local-gates.sh: exit 0. `git diff BASE..HEAD -- scripts .semgrep-baseline`: empty (no floor, gate or baseline touched)
- spec-only tsc (scratch tsconfig extending backend/tsconfig.json, files=[spec]), HEAD and BASE: exit 2 at both, the same 6 errors (finding 5)
- full backend tsc at 6656 MB: exit 134 (heap abort). Irrelevant here because specs are excluded and no non-spec file changed.
- Suppressions added in the diff (eslint-disable, ts-ignore, as any, skip/only/todo, || true): none (read every hunk). No assertion deleted: the matrix test's
  request builder moved verbatim into censusRequest(), and its assertions are unchanged.

My mutation proofs. Each was restored by copying the saved file back; `git status --short` was empty after each restore; the full spec then passed (run 2 above).
M1 (production gate, different from the worker's): release-authority-gate.service.ts decide() turns any decision denied with NOT_ENABLED
   into an admission. Result: exit 1, "refused_when_omitted=0", all 62 named, e.g. academic.assessment_definition.change=[true,201,null,"NOT_ENABLED"].
M2 (derivation narrowed): firstReleaseBusiness() excludes attendance.session.open. Result: exit 1 at the committed-census equality, diff `- "attendance.session.open"`.
M3 (catalogue drives the population): PRODUCTION_CENSUS_MUTATE=1 (attendance.session.open reclassified PUBLIC in memory). Result: exit 1, the same equality
   names `- "attendance.session.open"`. This shows the loop reads the live catalogue class.

Clause or gate collisions: INV-AUTHZ-341 and INV-AUTHZ-342 appear only on the branch under review. I checked all 137 refs from
`git ls-remote origin 'refs/heads/feature/b80-*'` plus feature/first-school-integration-20261215. No gate number was added.

Not run here: canonical Docker backend verification (no Docker daemon), full backend Jest suite, scripts/ci-local-gates.sh.
