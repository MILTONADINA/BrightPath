# ADR-007 pre-principal amendment: what has to be built after acceptance, and the engineering choices

**Not signed and not part of ADR-007.** A CTO engineering record (2026-11-28) that outlives the amendment draft, which is withdrawn when the owner accepts the amended ADR. It adds no rule: every rule is in the amendment text (T1 to T5). Where the text leaves a mechanism to the builder, the choice is recorded here with its reason, so that nobody has to guess (review 4, section 6).

## Engineering choices (CTO)

1. **"The registered 503" for a Bearer-alone request to a portal-only pre-principal step:** `RELEASE.AUTHORITY.UNAVAILABLE` (`backend/src/common/errors/error-codes.ts`), the only registered 503 with a stage-two channel meaning. Today the guard answers 403 (`AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED`) for this case: a defect against AC-006 as already signed, fixed without waiting for acceptance. The mixed cookie-plus-Bearer refusal stays as it is ("rejected as ambiguous").
2. **Subject reference:** HMAC-SHA-256 over the provider's account id (the auth user id) with the server-held key, base64url without padding. A missing key refuses sign-in and refresh and a key is never generated at boot (this rule is in T4).
3. **Proof of T2's refusal:** an existing manifest evidence binding keyed by a requirement id for the pre-principal response rule (ADR:559 gives manifests "atomic requirement, acceptance and evidence bindings"). Until that binding exists the baseline cannot reach `ENABLED`: the default is denial.
4. **`auth.bff.web_session_status`:** takes the stage-two scope kind `TENANT` (ADR:705-706); the catalogue vocabulary separates profile-scope kind from authentication class (ADR:482-485); the health, readiness, version-check, contact and provider-callback entries stop carrying `PRE_PRINCIPAL`.
5. **Cohort admission when no baseline is admitted for the target:** refused (ADR:887-888 "Missing, corrupt, stale or ambiguous authority denies the dependent operation"; ADR:572).
6. **Operation ids:** the sign-in, refresh and logout ids are NOT re-minted for the response change. ADR:474-475 defines one semantic operation by authentication, scope, canonical input and effect semantics, none of which changes; the wire change is carried by `client_versions` and the compatibility window (ADR:563).
7. **Refresh when the tenant link is gone:** refuse and end the session (this rule is in T4).

## The build list (from the amendment draft, version 5, section 5)

- Response rule: drop `userId`, `tenantId`, `role`, `mustChangePassword`, `assurance` and
  `mfaRequired` from the sign-in and refresh answers and add the subject reference:
  `backend/src/auth/bff-web-session.response.ts` (`principalSummary`, `issueSession`) and
  `backend/src/auth/dto/bff-web-session.dto.ts`; the portal reads those fields from the stage-two
  status read instead (T4; sheet:29).
- Response DTO and wire contract: `backend/src/auth/dto/bff-web-session.dto.ts`, then
  `backend/openapi.json` through `pnpm --filter backend swagger:export`.
- Subject-reference key read from server-only configuration: `backend/src/auth/bff-web-session.runtime.ts`.
- Portal compares the subject reference where it now compares `userId`:
  `apps/portal/src/lib/web-session/bff-session-client.ts:75`.
- Order check at a cohort's `DISABLED → STAGED` (T3 iii) and the baseline `ENABLED` refusal (T2):
  `backend/src/release-authority/release-authority-transition.helper.ts`; T2's proof is the evidence binding of choice 3.
- Containment at cohort admission (T3 iii): `backend/src/release-authority/manifest-admission.helper.ts`;
  with no admitted baseline the cohort is refused (choice 5).
- Fixed label for the three ids (T4): `backend/src/release-authority/release-authority-execution-registry.helper.ts`.
- Channel refusal fix: a Bearer-alone request to a portal-only operation answers the registered
  503; today it answers 403 `AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED`
  (`backend/src/common/errors/error-codes.ts:1719`), raised in
  `backend/src/common/guards/credential-channel.guard.ts`. Review 4 notes this is a defect against
  AC-006 as already signed (ADR:956-957) and need not wait for acceptance. Sign-in's channel term is
  met by the channel of the session it issues (T4); the guard's pass-through for a request with no
  credential must not stand in for that term.
- Catalogue scope split: the catalogue's profile-scope kind becomes separate from its
  authentication class (ADR:482-485); `auth.bff.web_session_status` takes a stage-two kind; the
  health, readiness, version-check, contact and provider-callback entries (:360, :387, :415, :443,
  :583) stop carrying `PRE_PRINCIPAL`: `backend/src/release-catalogue/release-catalogue.entries.ts`
  (vocabulary at `backend/src/common/release-operation-catalogue.helper.ts:53-58`).
- Practice generator stops staging a cohort, because a practice target has no `ENABLED` baseline
  (its own change, its own lane, after acceptance; sheet:28):
  `deploy/selfhost/practice/gen-practice-release-root.mjs`.
- Tests: fixture tests with signed test lists for production-mode sign-in, refresh and logout, the
  order refusal, the admission refusal and both channel refusals, in a `*.spec.ts` beside each file
  above, each refusal with a mutation proof.

