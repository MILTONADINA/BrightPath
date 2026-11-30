# P2 gap 1, part C: the channel refusal and the catalogue's scope split (2026-11-28)

Worker record. Not a receipt, not an approval, not a signature. ADR-007's text,
status and receipts are unchanged. ADR sentences are quoted from the signed
amendment in the acceptance-package clone
(`w-adr007-preprincipal-acceptance-package-1128`,
`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`, read only); line
numbers are that file's.

## Item 1: channel refusal fix (build-list choice 1)

ADR sentences implemented:

- ADR:1041-1043 (RELEASE-AUTH-AC-006): "a Bearer-authenticated request to an
  operation that names only `BFF_SESSION` is denied at stage two with the
  registered 503, and a request carrying both cookie and Bearer stays rejected
  as ambiguous (ADR-005)."
- ADR:792-793 (T4): "A request to any of the three that carries both the portal
  cookie and a Bearer token is refused as ambiguous first, before any other
  channel check (ADR-005)."
- ADR:795-796 (T4): "A request to any of the three that carries a Bearer token
  and no portal cookie is denied at stage two, before the handler, with the
  registered 503 (AC-006)."
- ADR:797-801 (T4): "Sign-in runs before any credential exists: for it, the
  stage-two term ... is met by the channel of the session it issues, which is
  `BFF_SESSION` only".

What changed (`backend/src/common/guards/credential-channel.guard.ts`):

- Bearer present, no portal cookie, operation names only `BFF_SESSION`: now
  `throw releaseAuthorityUnavailable()` (the 503 the release-authority gate
  throws for every refusal, `release-authority-gate.service.ts:179`; code
  `RELEASE_AUTHORITY_UNAVAILABLE`, the registered legacy alias of
  `RELEASE.AUTHORITY.UNAVAILABLE` in `LEGACY_CODE_ALIASES`). Previously 403
  `AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED`.
- Unchanged, still 403: cookie plus Bearer (`AUTH.CREDENTIAL.MIXED`, ADR:792-793
  and AC-006 keep it as the ambiguous refusal); a portal cookie on an operation
  that does not name `BFF_SESSION` (`AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED`: no
  ADR sentence names another answer for that case).
- Unchanged: a request with no credential passes this guard. It is not sign-in's
  channel term; it reaches the route's own authentication.

Tests:

- `credential-channel.guard.spec.ts`: Bearer alone gives 503 equal to
  `releaseAuthorityUnavailable().getResponse()`; unverified and verified-looking
  Bearers get the same answer; mixed stays 403 MIXED; cookie on a Bearer-only
  operation stays 403 CHANNEL_NOT_ADMITTED (presented and intake-verified).
- `credential-channel.refusal.http.spec.ts` (real configureApp, filter, router,
  `BffWebSessionController`, `SupabaseGuard`/`SupabaseStrategy`): Bearer alone
  on login, status, refresh and logout gives 503 before any lifecycle or budget
  call; the 503 is identical in status, headers and body (minus per-request
  values) for the admitted status read and for a portal-only operation refused
  at stage one as disabled or uncatalogued; cookie plus Bearer gives 403 MIXED;
  a no-credential status read gives 401 (not 503, handler not reached); a
  no-credential refresh and logout give 401 with no lifecycle effect.
- Mutation proofs: removing the 503 branch fails 4 tests; folding the mixed
  case into the 503 fails 3 tests.

Not done, and why:

- Stage one in the HTTP spec is a stub that throws the same exported function
  the real gate throws; booting the real gate with a signed boot policy is the
  release-authority lane.
- The feature-42 guard (`backend/src/auth/web-credentials/credential-channel.guard.ts:82-86`,
  auth lane) throws a different 503 body (`DomainException`, message "...serve
  this request."). Today its manifest is empty, so it never fires; once it does,
  two 503 bodies exist. Reported, not changed.
- Wire shape: status, refresh and logout can now answer 503 to a Bearer alone,
  but `@BffSessionApiErrors(401, 403, 429)` on those three routes
  (`backend/src/auth/bff-web-session.controller.ts`, auth lane) does not list
  503; login already lists it. After the auth lane adds it, the CTO regenerates
  `backend/openapi.json` with `pnpm --filter backend swagger:export`.

## Item 2: catalogue scope split (build-list choice 4)

ADR sentences implemented:

- ADR:482-484: "The catalogue maps each ID to ... profile-scope kind,
  authentication class, ..." (two facts).
- ADR:733-734: "public, pre-authenticated, user, machine, provider-callback,
  control-plane and reconciliation classes" (the class vocabulary).
- ADR:738: "`PRE_PRINCIPAL` is a first-class authentication class inside
  `PUBLICATION` scope".
- ADR:748-753: "This ADR admits exactly three operations as `PRE_PRINCIPAL`:
  ... No other operation is `PRE_PRINCIPAL` until an amendment of this ADR
  names its id; a catalogue `scope_kind` of `PRE_PRINCIPAL`, an operation
  class, a route prefix or a decorator never makes an operation
  `PRE_PRINCIPAL` on its own."
- ADR:489-490: "Missing ... metadata fails the production build and startup."

What changed:

- New `backend/src/common/release-operation-authentication-class.helper.ts`:
  `AUTHENTICATION_CLASSES` (the ADR:733-734 list, "pre-authenticated" spelled
  `PRE_PRINCIPAL`), the closed `PRE_PRINCIPAL_OPERATION_IDS` (sign-in, refresh,
  logout), per-entry rules and the catalogue completeness check.
- `CatalogueEntry` gains `authentication_class`; `ScopeKind` gains
  `PUBLICATION`. `validateCatalogueEntry` refuses an unknown class,
  `PRE_PRINCIPAL` on any other id, `PRE_PRINCIPAL` outside `PUBLICATION`
  scope, and a listed id with another class. Aliases must also share the
  class. Startup (`evaluateCatalogueTotality`) and the release build
  (`verifyReleaseBuild`) refuse an entry with no class. The class is optional
  in the TypeScript type only, so fixtures in other lanes stay valid.
- Entries (`release-catalogue.entries.ts`), scope kind per entry:

  | entry | was | now | ADR line |
  | --- | --- | --- | --- |
  | `auth.bff.web_session_login`, `_refresh`, `_logout` | PRE_PRINCIPAL | PUBLICATION, class PRE_PRINCIPAL | 738; 682-684 "served by the cohort-free `ENABLED` `PUBLICATION` baseline" |
  | `auth.bff.web_session_status` | PRE_PRINCIPAL | TENANT, class USER | 784-786 "is not one of the three: it runs at stage two"; 720 "the exact TENANT(tenant_id) or SCHOOL(...) scope" |
  | `meta.health.liveness`, `meta.health.readiness` | PRE_PRINCIPAL | CONTROL_PLANE | 404 "8. tenant-data-free liveness/readiness probes."; 406-407 "The corresponding control-plane operations are authenticated under their exact boot-policy class; they are not tenant-profile operations."; table rows 108-109 |
  | `meta.version_policy.check` | PRE_PRINCIPAL | PUBLICATION | 738-740 "inside `PUBLICATION` scope for exactly ... version check" |
  | `public.lead.contact_submit` | PRE_PRINCIPAL | unchanged (left) | none assigned: 680-681 refuses "contact or lead capture" from the baseline and names no other kind |
  | `auth.oauth.provider_callback` | PRE_PRINCIPAL | unchanged (left) | none fixed: 693-695 maps a callback "server-side to exactly one provider, tenant, school and profile scope" |

- Authentication class of every other entry restates its existing
  `operation_class`: PUBLIC to PUBLIC, BUSINESS_HTTP and GENERIC_SYNC to USER,
  PROVIDER_CALLBACK to PROVIDER_CALLBACK, RELEASE_CONTROL to CONTROL_PLANE,
  RECONCILIATION_RECOVERY to RECONCILIATION. No behaviour reads it except the
  rules above.

Tests: `release-catalogue-authentication-class.spec.ts` (census by id: exactly
the three carry `PRE_PRINCIPAL`; a fourth is refused; the legacy `scope_kind`
`PRE_PRINCIPAL` set is exactly contact and the OAuth callback and none of them
is in the class; scope and class rules; startup and build refuse a missing
class; aliases that differ in class differ). Mutation proofs: admitting
`PRE_PRINCIPAL` off the id list fails 1 test; a fourth `PRE_PRINCIPAL` entry
(status) fails 5 tests; removing the startup completeness check fails 1 test.

Not done, and why:

- Contact and the OAuth callback keep `scope_kind: 'PRE_PRINCIPAL'`. Build-list
  choice 4 says they stop carrying it; the ADR assigns them no kind, and the
  ADR wins (task rule). This is a difference between the build list and the ADR.
- Health readiness keeps class PUBLIC (its `operation_class`), while ADR table
  row 109 says "operator session required (D-CP-6)". Not changed: open question.
- Version check keeps class PUBLIC: ADR:740 names it in the pre-principal class,
  but ADR:809-811 admits no id for it, so it cannot carry `PRE_PRINCIPAL`.
- `boot_rule: 'PRE_PRINCIPAL_THROTTLED'` is a boot rule, not a class or a scope;
  left unchanged on status, version check and contact.

## Item 3: derived checks

Run here: `node --test scripts/operation-catalogue.test.mjs`,
`node scripts/check-release-catalogue.mjs` and its `--selftest`,
`node --test scripts/adr007-release-build.test.mjs`,
`node scripts/generate-operation-catalogue.mjs --check`; no derived file
changed. Outside the lane: `scripts/check-release-catalogue.mjs:115` builds the
alias key from `semantic_digest`, `operation_class`, `scope_kind` and
`effect_class` only; adding `authentication_class` there matches the backend
alias rule (a CTO change; no generator output depends on it).
`backend/openapi.json` and the Dart SDK are not regenerated (CTO, at integration).

## Line-number differences from the task text

The task cites AC-006 "near lines 956-957" and status "near 705-706"; in the
signed amendment AC-006's 503 sentence is at 1041-1043, 705-710 is the
stage-one block, the stage-two TENANT term is at 720 and the status sentence at
784-786. No content difference.
