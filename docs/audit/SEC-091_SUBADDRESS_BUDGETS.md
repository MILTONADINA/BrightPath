# SEC-091 — subaddress variants share mailbox budgets

## Authorized boundary and requirement

Batch 76, roadmap item 51; baseline `ff7bdd46c941b134c60f2c8e954773bf3287f458`.
The worker assignment requires case and local-part `+tag` variants to spend
one existing mailbox allowance, without changing the delivery address or
revealing account existence. INV-SEC-198 states the falsifiable requirement;
INV-SEC-106 retains the shared-normalizer requirement. The new id was checked
with `git grep -n 'INV-SEC-198' -- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`
before its addition (lookup exit 1, no match).

The fix is budget-key normalization, not provider-specific identity aliasing.
NFKC, whitespace and case behavior is preserved; the first local-part `+` and
its suffix are removed only for budgets. Dots and domains remain distinct,
and a phone number beginning with `+` is not rewritten. Exact identity lookup,
delivery, stored challenge ownership and successful-login familiar-address
markers retain tags. No account merge or mailbox ownership inference is added.

## Same-shape sweep

The sweep searched backend production sources for `normalizeBudgetIdentifier`,
`normalizeMailbox`, `normaliseIdentifier`, email normalization, rate-limit
checks, ordered budget charges and provider OTP/recovery operations. Client
provider Auth call sites were read only to identify the external boundary.

| Path / entrypoint | Result |
| --- | --- |
| `auth/auth-verification-challenge.helper.ts`; public `auth/verification/generate`, `resend`, `verify` | Issue and matched-verification identifier budget keys now use the canonical budget normalizer. Generate/resend retain the three-per-3600-second issue limit; matched verification retains three per 900 seconds. Challenge handles and stored `email-verify:<tagged mailbox>` identifiers remain exact. Unmatched attempts still spend only the submitted handle's budget. |
| `auth-ceremonies/recovery.service.ts`; public `auth/recovery/request` and internal invitation setup issuance | Pair and mailbox-wide issuance subjects now use the budget normalizer, separately from exact account lookup and notification destination. Source/global limits and narrow-to-wide ordering are unchanged. |
| `common/session-custody/login-budget-guard.helper.ts`, `login-budget.helper.ts`; `auth/web-session/recovery/*`, `setup/*`, login and other classified ceremonies | Existing pair, identifier and unfamiliar-address ceiling builders inherit tag folding from the canonical normalizer. The real recovery/start route metadata is exercised by the attack test. |
| `auth/web-ceremonies/recovery-ceremony.helper.ts`, `ceremony-link.store.ts` | Account lookup keeps the exact submitted mailbox. Internal link issuance budgets are already keyed by server-resolved user id, not caller email; unchanged. Recovery's generic accepted result remains unchanged. |
| `auth-ceremonies/password-login-budget.helper.ts` | Switched its pair/account budget subjects from the tag-preserving mailbox helper to the canonical budget normalizer. Credentials and account lookup are not rewritten. |
| `auth/passkey-authentication.helper.ts` | Existing email-derived budget builder inherits tag folding. Exact profile lookup continues using the original email. User-id and source budgets are unchanged. |
| `common/abuse-budget/abuse-budget-policy.helper.ts`, `abuse-budget-key.helper.ts` | Existing `normaliseIdentifier` delegation folds email targets before their opaque HTTP target hash is built; budget dimensions and limits are unchanged. |
| `communication/email/system-email/system-email-budget.helper.ts` | Existing keyed recipient budget inherits tag folding, covering system-mail purposes including signup resume/recovery. The rendered envelope and destination are not altered. |
| `auth/provider-internal-transport.helper.ts` | Existing identifier-based private-provider limiter attribution inherits tag folding. Provider-id attribution and request payloads are unchanged. This is not a hosted provider setting change. |
| `auth/signup-intents.service.ts`, `signup-intents.controller.ts` | Public resume requests have a source throttle and the shared system-mail recipient budget above. Exact intent lookup and recipient remain unchanged; unknown intents still return generic success. |
| `onboarding/onboarding-otp.service.ts`; authenticated email OTP | Already budgets by authenticated user id, not email. Those limits stay unchanged; its delivery/challenge spelling helper explicitly retains tags. |
| `misc/misc-auth-otp*.ts`, `misc-guardian-verify.service.ts` | Authenticated phone/guardian flows budget by user/tenant/challenge id, not caller email; unchanged. |
| `auth-ceremonies/application-intake-policy.helper.ts:contactDigest`, recruitment contact hashing | Contact duplicate-review/record digests, not verification/recovery issuance budgets; deliberately unchanged. |
| `common/session-custody/login-familiar-address.helper.ts` | Tag-preserving spelling is required: a successful login for a tagged provider identity cannot grant familiarity to a different identity merely because their abuse budgets are shared. |

Provider residual: Flutter's `supabaseResetPassword` calls provider Auth directly
in `apps/flutter/lib/core/auth/auth_actions.dart:100`. It cannot be protected by
a NestJS counter. GoTrue/Supabase has independent address-keyed provider limits;
the self-host public proxy refuses recovery/OTP/resend, while hosted effective
settings and native recovery require owner evidence. The SEC-091 section in
`docs/ops/PROVIDER_AUTH_SETTINGS.md` records this boundary. Hosted settings were
not modified and no live provider probe was run.

## Attack-first and mutation receipts

All commands ran in this worker session. Dependencies were synchronized first
using `pnpm install --frozen-lockfile --prefer-offline` (exit 0; decisive line
`Lockfile is up to date, resolution step is skipped`). Heavy commands were
preceded by `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`
and run at `nice -n 10`; Jest always used `--maxWorkers=3`.

The initial attack test was written before changing production code. At the
baseline HEAD, this command exited 1:

```sh
nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/auth/auth-verification.issue-budget.spec.ts
```

Decisive output: `Tests:       2 failed, 3 passed, 5 total`.
The fourth tagged request returned success while a fourth plain-address request
returned `rate_limited`. The expanded pre-fix attack, adding the real recovery
service and BFF guard, also exited 1:

```sh
nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/auth/auth-verification.issue-budget.spec.ts src/auth-ceremonies/SEC-091.subaddress-budget.spec.ts src/common/session-custody/login-budget-recovery.guard.spec.ts
```

Decisive output: `Tests:       11 failed, 14 passed, 25 total`.
After the fix, the same three-file command exited 0:
`Tests:       25 passed, 25 total`.

The verification-attempt and cross-source recovery tests were then added. The
following four-file command passed before mutation (exit 0;
`Tests:       29 passed, 29 total`):

```sh
nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/auth/auth-verification.issue-budget.spec.ts src/auth/auth-verification.verify-budget.spec.ts src/auth-ceremonies/SEC-091.subaddress-budget.spec.ts src/common/session-custody/login-budget-recovery.guard.spec.ts
```

Mutation: replace the normalizer's
`return normalized.slice(0, plus) + normalized.slice(at);` with
`return normalized;`, leaving all callers and assertions intact. The same
four-file command then exited 1:
`Tests:       13 failed, 16 passed, 29 total`.
Restoring the exact folding expression and running the same command with
`--verbose` exited 0: `Tests:       29 passed, 29 total`.
After the final additional signup-opacity case, the four-file mutation was
repeated against the final test sources: exit 1,
`Tests:       14 failed, 16 passed, 30 total`.
The folding expression was then restored, and the five-file command below
also included the sibling-subaddress ownership test: exit 0,
`Tests:       38 passed, 38 total`.
No mutation remains in the source.

```sh
nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/auth/auth-verification.issue-budget.spec.ts src/auth/auth-verification.verify-budget.spec.ts src/auth-ceremonies/SEC-091.subaddress-budget.spec.ts src/common/session-custody/login-budget-recovery.guard.spec.ts src/auth/public-surface-challenges.G25.spec.ts
```

## Additional local verification

The focused tests exercise equal fourth-request refusals, separate base-mailbox
and domain budgets, shared generate/resend and matched-verification budgets,
existing/unknown mailbox opacity, exact tagged delivery/lookup/challenge
ownership, Unicode forms, preserved phone identifiers and tag-specific
successful-login familiarity. Store/provider doubles do not establish hosted
provider behavior, real SMTP delivery, database concurrency or browser behavior.

The adjacent mail/recovery regression command enumerated 22 specific suites and
returned exit 0: `Tests:       178 passed, 178 total` (before the final two
additional opacity/ownership cases). The budget/guard/password/passkey command
enumerated 15 specific suites and returned exit 0:
`Tests:       136 passed, 136 total`.
The seven-suite signup/onboarding/system-email sibling run below exited 0:
`Tests:       165 passed, 165 total`.

The exact adjacent and sibling regression commands were:

```sh
nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/auth/auth-verification.issue-budget.spec.ts src/auth/auth-verification.verify-budget.spec.ts src/auth-ceremonies/SEC-091.subaddress-budget.spec.ts src/auth/auth-verification.service.spec.ts src/auth/auth-verification.controller.spec.ts src/auth/auth-verification-adjudication.spec.ts src/auth/auth-verification-code-digest.spec.ts src/auth/public-surface-challenges.G25.spec.ts src/auth/public-surface-refusals.G25.spec.ts src/auth/provider-internal-transport.helper.spec.ts src/auth-ceremonies/recovery-budget-abuse.spec.ts src/auth-ceremonies/bp-identity-recovery-001-fr-003.spec.ts src/auth-ceremonies/fr-003-recovery-ceremony.spec.ts src/auth-ceremonies/fr-013-ceremony-values-row.spec.ts src/auth-ceremonies/recovery.controller.spec.ts src/auth/web-ceremonies/ceremony-link.store.spec.ts src/auth/web-ceremonies/recovery-invitation-opacity.http.spec.ts src/communication/email/system-email/system-email-budget.helper.spec.ts src/communication/email/system-email/resolvers/signup-verification-code.resolver.spec.ts src/communication/email/system-email/resolvers/signup-verification-code.provider.spec.ts src/communication/email/system-email/resolvers/onboarding-verification-code.resolver.spec.ts src/communication/email/system-email/resolvers/onboarding-verification-code.provider.spec.ts
nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/common/session-custody/login-budget-recovery.guard.spec.ts src/common/session-custody/login-budget.guard.spec.ts src/common/session-custody/login-budget.helper.spec.ts src/common/session-custody/login-budget-guard.cov.spec.ts src/common/session-custody/login-budget-account-ceiling.spec.ts src/common/session-custody/login-budget-abuse.spec.ts src/common/session-custody/budget-ledger.helper.spec.ts src/common/abuse-budget/abuse-budget.service.spec.ts src/common/abuse-budget/abuse-budget.guard.spec.ts src/common/abuse-budget/abuse-budget-key.cov.spec.ts src/common/abuse-budget/abuse-budget.service.cov.spec.ts src/auth-ceremonies/bp-identity-password-001-fr-002.spec.ts src/auth-ceremonies/fr-002-password-ceremony.spec.ts src/auth-ceremonies/us-05-2-password-sign-in.spec.ts src/auth/passkey-authentication.helper.spec.ts
nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/auth/signup-intents.service.spec.ts src/auth/signup-intents-enumeration.spec.ts src/auth/signup-intents-resume-email.spec.ts src/onboarding/onboarding-otp.service.spec.ts src/onboarding/onboarding-otp-consume-storage.spec.ts src/communication/email/system-email/system-email-boundary.service.spec.ts src/communication/email/system-email/system-email-issuance.store.spec.ts
```

Production typecheck:

```sh
nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --filter backend exec tsc --noEmit -p tsconfig.build.json
```

Exit 0, recorded as `SEC091_TYPECHECK_EXIT=0`.

Every changed TypeScript file was explicitly passed to backend ESLint with
`--max-warnings=0`; the final lint run exited 0 (`SEC091_ESLINT_EXIT=0`). Initial
Prettier-only failures were corrected with no rule suppression.

```sh
nice -n 10 pnpm --filter backend exec eslint src/common/session-custody/budget-identifier.helper.ts src/common/session-custody/login-familiar-address.helper.ts src/common/session-custody/login-budget-recovery.guard.spec.ts src/auth-ceremonies/ceremony-hash.helper.ts src/auth-ceremonies/password-login-budget.helper.ts src/auth-ceremonies/recovery.service.ts src/auth-ceremonies/SEC-091.subaddress-budget.spec.ts src/auth/auth-verification-challenge.helper.ts src/auth/auth-verification.issue-budget.spec.ts src/auth/auth-verification.verify-budget.spec.ts src/auth/public-surface-challenges.G25.spec.ts src/communication/email/system-email/resolvers/signup-verification-code.template.ts src/communication/email/system-email/resolvers/onboarding-verification-code.template.ts --max-warnings=0
```

The named security checks ran without baseline or inventory edits:

```sh
nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest
nice -n 10 node scripts/check-tenancy-invariants.mjs
nice -n 10 node scripts/security-inventories.mjs --check
```

Combined exit 0 (`SEC091_SECURITY_CHECKS_EXIT=0`); decisive output includes
`selftest OK: 38 probe and ratchet cases hold` and
`security inventories: current`.

The first traceability run correctly refused the not-yet-created evidence file:
`  INV-SEC-198 cites docs/audit/SEC-091_SUBADDRESS_BUDGETS.md, which is not a repo-relative regular file.`
This file supplies that referenced evidence; the final traceability result must
be checked separately, not inferred from this creation. The second run also
correctly rejected treating Markdown as mechanical enforcement:
`  INV-SEC-198 cites docs/audit/SEC-091_SUBADDRESS_BUDGETS.md, but Markdown is not a mechanical check or a wired PROCESS control.`
The report link was moved to the rationale, leaving the four actual test files
under `Enforced by`. The corrected run exited 0 with decisive output `PASS` and
`SEC091_SPEC_TRACEABILITY_EXIT=0`. The source-cap check also exited 0:
`PASS: 8198 source files scanned with four per-tree floors`.

```sh
nice -n 10 node scripts/check-spec-traceability.mjs
nice -n 10 python3 scripts/code-quality-subgates.py god-files
```

This is bounded local implementation evidence, not canonical whole-backend
coverage, graph admission, release approval or live deployment. No endpoint,
DTO, release-catalogue binding, migration, audit-fact writer, generated contract,
provider setting, floor, baseline or ratchet was changed. Full backend/CI runs
belong to the separate canonical runner lane.
