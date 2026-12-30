# ADR-007 pre-principal amendment draft (2026-11-28): what was read, confirmed and corrected

Evidence only. This job wrote one unsigned draft,
`docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md`, and this note. It
changed no ADR, status line, receipt, profile, key, digest, catalogue entry or code,
and approves nothing. RELEASE-AUTH-AC-012 is untouched.

- Base: `c0126974e7` (the gap-1 record).
- ADR-007 SHA-256 on this branch: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`,
  equal to the value bound by `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:15`.

## 1. What was read

- `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` in full, lines 1-1226.
  Line ranges relied on: 3-37, 64-65, 85-86, 370-383, 413-415, 417-457, 550-572,
  582-602, 629-675, 685-732, 999-1011, 1064, 1095, 1100.
- `docs/evidence/p2-gap1-preprincipal-signin-20261128.md` in full, lines 1-186.
- `docs/evidence/p2-production-mode-practice-run-20261127.md` lines 1-60 and 150-205
  (section 5 finding 1 at 161-165).
- `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md` lines 1100-1125
  (D10-9 at 1108, rationale at 1110, J-C11 bullet at 1119) and 2349-2357 (J-C11).
- `docs/architecture/ADR/ADR-012-AMENDMENT-A1-DRAFT.md` lines 1-120 and 360-406, for the form.
- Code, read only: `backend/src/release-authority/` (`profile-evidence-admission.helper.ts:150-200`,
  `release-authority-execution-registry.helper.ts:25-60,160-185`,
  `release-authority-execution-boundary.helper.ts:1-200`, `release-authority-decision.helper.ts:40-116`,
  `profile-selector.helper.ts:55-95`, `profile-policy-admission.helper.ts:10-95`,
  `release-authority.types.ts:85-150,220-228`, `practice-release-stack.helper.ts:1-80`),
  `backend/src/release-catalogue/release-catalogue.entries.ts:455-575`,
  `backend/src/release-catalogue/adr007-release-build.helper.ts:70-130`,
  `backend/src/auth/web-credentials/credential-channel.ts`,
  `backend/src/auth/bff-web-session.controller.ts:60-149`,
  `backend/src/auth/bff-web-session.response.ts:26-37`,
  `deploy/selfhost/practice/gen-practice-release-root.mjs:25-40,300-315`.

## 2. Gap-1 claims confirmed

- Every ADR quotation in gap-1 section 2 matches the cited lines: `:413-415`, `:637-638`,
  `:653-658`, `:664-667`, `:670-675`, `:697-699`, `:718-721`, `:723-732`, `:582-583`; and
  in section 5: `:550-552`, `:554-556`, `:571-572`, `:952-957`.
- `publication_id` occurs nowhere in ADR-007 (`grep -c` returns 0). The code shape is
  `{ kind: 'PUBLICATION'; publication_id: string }` (`release-authority.types.ts:113`).
- D10-9 is `OD:1108` and says "per environment"; the J-C11 bullet is `OD:1119`.
- The installed adapter models only `BUSINESS_HTTP` (`release-authority-execution-registry.helper.ts:37-38`)
  and skips other classes and unmapped scopes (`:171-172`, `scopeKindOf` at `:41-51`).
- The four BFF entries are `AUTHENTICATION_BFF`, `scope_kind: 'PRE_PRINCIPAL'`, `BP-RELEASE-TCB-001`
  (`release-catalogue.entries.ts:463-570`).
- `OPERATION_SCOPE_MISMATCH` is at `profile-evidence-admission.helper.ts:174-175` (the loop header is `:173`).
- `deriveCredentialChannel` returns `null` without a principal (`credential-channel.ts:17-22`).
- The practice generator emits a SCHOOL-scoped profile that also lists the four BFF ids
  (`gen-practice-release-root.mjs:30-37`, `:309`, `:312`) and no `PUBLICATION` baseline.

## 3. Gap-1 claims corrected or completed

1. The catalogue value `scope_kind: 'PRE_PRINCIPAL'` is wider than the ADR class. Nine entries carry it,
   including `public.lead.contact_submit` (`release-catalogue.entries.ts:436-443`, `operation_class: 'PUBLIC'`),
   which ADR `:674-675` refuses in the baseline, plus the two health probes, the version check and
   `auth.oauth.provider_callback`. Gap-1 section 1 names only the four BFF entries. A resolver keyed on
   that value alone would breach ADR `:730-731`; the draft's P-1 keys membership on a literal id list.
2. Status is already post-authentication in code: `SupabaseGuard` (`bff-web-session.controller.ts:101`) and
   `hasValidatedBffPrincipal` (`:109`), while login, refresh and logout are `@Public()` (`:73`, `:117`,
   `:135`). Gap-1 Q2 treated status only as a list question.
3. Login, refresh and status all return the principal summary with `tenantId` and `role`
   (`bff-web-session.response.ts:30-32`), in tension with ADR `:671` "reads no tenant data". Gap-1 did not
   record this; the draft adds it to Q2.
4. Selection already filters by the observed deployment target before scope
   (`profile-selector.helper.ts:64-68`; key from `release-authority-decision.helper.ts:61`). Gap-1 Q1 did not
   note it; it is why the draft recommends the target key as `publication_id`.
5. Q3 is sharper than gap-1 stated: the stage-one conjunction (ADR `:690-695`) has no channel term, the
   channel term is stage two only (ADR `:708`), admission requires a non-empty channel set for every enabled
   operation (`profile-policy-admission.helper.ts:18-29`, `:74-85`), and the runtime derives and checks a
   channel only for USER definitions (`release-authority-execution-boundary.helper.ts:107-111`, `:186-191`).
6. On the conflict, the ADR's own text supports D10-9: ADR `:661-664` restates the containment check, and
   no ADR sentence requires an operation's scope kind to equal its manifest's. The code is the stricter
   side. Gap-1 left the side open.

## 4. What this job did not do

No code, no test of new behaviour (none was written), no generator change, no stack start, no receipt.
The draft's "What stays open after acceptance" section lists the remaining work.
