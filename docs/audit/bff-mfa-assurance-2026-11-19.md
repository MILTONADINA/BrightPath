# BFF TOTP assurance implementation — 2026-11-19

Local implementation notes, not release or production evidence. No graph or handoff tooling was run.

## Governing clauses

- Feature 05 **FR-004 / BP-IDENTITY-MFA-001**: "provider-owned TOTP in release 1"; "BrightPath MUST NOT run a parallel TOTP seed or code verifier." Acceptance **BP-BLUEPRINT-0148-R01-AC-001** rejects a BrightPath verifier. **BP-IDENTITY-MFA-AC-001**, **BP-BLUEPRINT-0149-R01-AC-001** require replay/downgrade/outage safety.
- Feature 05 **FR-014 / INV-AUTHZ-022**: authorization uses "one immutable per-request snapshot of live user, tenant, leaf school, role, subscription, MFA and revocation state". **SC-006** distinguishes an "aal2 session" from "a fresh step-up bound to the purpose".
- Feature 42 **FR-009 / BP-SESSION-ELEVATE-001 / BP-SESSION-ELEVATE-AC-001**: "current password plus fresh TOTP, valid 15 minutes, bound to that purpose per LB-06-F08"; wrong purpose, expiry, rotation and factor removal cannot reuse proof. **FR-010 / BP-BLUEPRINT-0150-R02-AC-001** binds enrolment to exact session/principal and fences replacement. **FR-014** prohibits biometric-created server elevation. **FR-007** requires encrypted provider custody.
- **SECURITY_SPEC §1.6 / SEC-AUTH-AC-001 / SEC-AUTH-AC-002**: provider owns factors, challenges and verification; "Missing, stale, replayed, downgraded or ambiguous assurance fails closed".
- **ADR-005 decisions 1–4, 6; AUTH-WEB-AC-001, 003–007**: NestJS mediation, no browser provider tokens, encrypted custody, transactional MFA elevation, current session/authority and single-use MFA challenges.
- **INV-SEC-015** establishes the canonical session; **INV-AUTHZ-022** supplies the immutable authorization boundary. Neither specifies an aal2 lifetime or a literal MFA route allowlist. **OWNER-IDENTITY-001 Option A** requires MFA for the operator/administrator population on every non-allowlisted route; existing guard behavior remains strict.

## Design

The browser keeps `/auth/web-session/...`. Enrol/verify, challenge, own factor-reference discovery, elevation and existing sign-out are authenticated MFA-exempt ceremony routes, retaining BFF Origin/Fetch Metadata/CSRF and principal validation. Product routes remain denied without current assurance.

GoTrueMfaProvider calls GoTrue `/auth/v1/factors`, factor challenge and verify APIs using credentials decrypted only inside NestJS. Signed returned tokens must have aal2, the same subject, tenant and provider session. Purpose elevation also verifies the current password and terminates the temporary password-check provider session.

A successful provider verification fences the pre-verification epoch, BFF id/generation, handle, tenant, credentials and live expirations under principal-then-session locks. The same transaction consumes proof/replay receipts, writes `auth_mfa_elevations`, updates encrypted provider credentials and writes the redacted audit event. Assurance is therefore exactly what the existing immutable request snapshot/MFA guard reads. No raw code, seed or provider token is added to a browser response or replay receipt.

The additive migration binds assurance to BFF id/generation. Reader predicates require an unrevoked current-epoch proof, not in the future, younger than 15 minutes, and (for BFF proof) its still-active original custody generation. Logout, rotation or epoch change drops assurance. Missing schema fails toward aal1.

GoTrue consumes challenge IDs and accepts adjacent TOTP time steps. Existing per-factor step CAS is retained; 90-second keyed code receipts additionally reject code replay across those step boundaries. Receipts use domain-separated HMAC with all retained BFF key versions, not a code verifier. They expire after the provider's fixed ±1/30-second acceptance span; expired rows are lazily removed for the same principal/factor. No new key is required.

Provider-backed replacement stays denied at both start and pending verification. Its removal/revoke-all flow was previously unavailable through the disabled provider and is not enabled by this change. Existing fallback-helper checks remain intact.

## Open questions and decided fallback

1. Searching `features/`, `BLUEPRINT.md` and `SECURITY_SPEC.md` found no explicit session aal2 lifetime. Per the user's decision, use the shortest stated MFA-proof lifetime: Feature 42 FR-009's 15 minutes, also revoked on logout, rotation and principal-epoch change. Owner question: should session assurance eventually have a separately approved lifetime?
2. Feature 05 names `/auth/mfa/...`; Feature 42 names `/auth/web/elevate`; the implemented ADR-005 boundary uses `/auth/web-session/...`. Keep implemented browser paths per the user's decision; reconcile documentation separately.
3. Provider-backed factor replacement/removal needs its own complete provider-effect/revoke-all transaction/recovery design before activation. It remains denied.
4. Replay-receipt expiry is enforced on use and lazily purged; an operational sweep for expired receipts of inactive principals is not established here. Provider MFA skew/version must remain pinned to the documented acceptance span or replay retention must be tightened accordingly.

Requested destination: `~/Library/Application Support/BrightPath/workers/open-questions/bff-mfa-assurance-2026-11-19.md`. The current managed sandbox permits writing only this checkout and temporary directories, with approval disabled. That destination cannot be written in this session; this note retains the requested questions in the checkout.

## Verification results

- Final requested diagnostic backend run: **29 Jest suites, 301 tests passed**. The PGlite integration fixture executes **17 scenarios** using actual custody/reader SQL and MFA policy/helper code, with synthetic GoTrue HTTP transport and token-validator boundary. No live provider was contacted. It covers password-only denial, enrol+verify, later challenge, purpose password+TOTP, another provider session, logout/rotation/epoch/expiry/future proof, in-flight fences, outage/downgrade/session mismatch, step and adjacent-step replay, consumed proof and audit rollback.
- `npx tsc --noEmit --pretty false`: passed with `NODE_OPTIONS=--max-old-space-size=12288`. Default-heap attempt exhausted memory; retry used the repository-documented heap allowance.
- `cd backend && npm run swagger:export`: passed; build and generated `backend/openapi.json` reviewed (183 additions, no deletions). Synthetic export configuration and a preload blocked `.env` reads. No generated file was hand-edited.
- Existing `bff-provider-exchange.helper.spec.ts`: **45 environmental failures**, all `listen EPERM` binding `127.0.0.1`. The earlier broader run also caught one exact-call helper assertion; it was strengthened to include the passed session context, and all helper tests pass in the final run. No tests were skipped or deleted.
- New Semgrep invariant checked separately; full directory scan found two existing, unchanged findings: `ceremony-link.store.ts` advisory-lock `$queryRaw` (`INV-CONC-037`) and `mfa-ceremony.helper.ts` nullable tenant coercion (`INV-TENANCY-012`). No baseline was weakened. CLI startup required the system CA bundle and writable temporary log/settings locations.
- `git diff --check` passes. Changed controllers remain below 150 lines. No `*.service.ts` or portal source was changed. No commits, pushes, live migrations, graph/handoff commands or secret-file reads occurred.

### Mutation proofs

Each mutation was applied alone, the focused Jest spec failed for its expected behavioral assertion, and the exact original source was restored. Final tests pass after restoration.

| Removed protection | Failure observed |
| --- | --- |
| `/elevate` MFA exemption | metadata exemption expected true, received undefined |
| Assurance expiry predicate | expired assurance allowed instead of denied |
| Reader BFF generation match | rotated session allowed instead of denied |
| Reader principal epoch match | old-epoch assurance allowed instead of denied |
| Pre-verification epoch fence | in-flight epoch change returned success |
| Pre-verification generation fence | in-flight rotation returned success |
| Transactional factor proof consumption | second code in same factor time step accepted |
| Adjacent-step keyed replay receipt | repeated code accepted after local step advanced |
| Current-password result check | purpose step-up with wrong password unexpectedly succeeded |

Logs are retained in `/private/tmp/bff-mfa-*.log`; machine-readable initial eight mutation outcomes are in `/private/tmp/bff-mfa-mutations.json`. These are local diagnostic evidence, not canonical release receipts.

## Files changed

- `.claude/semgrep/brightpath-invariants.yml`
- `backend/openapi.json`
- `backend/src/auth/auth.module.ts`
- `backend/src/auth/bff-mfa-assurance.spec.ts`
- `backend/src/auth/bff-provider-exchange.helper.ts`
- `backend/src/auth/mfa-session-proof.helper.ts`
- `backend/src/auth/web-ceremonies/bff-mfa-challenge.controller.ts`
- `backend/src/auth/web-ceremonies/bff-mfa-custody.helper.ts`
- `backend/src/auth/web-ceremonies/bff-mfa.pglite-runner.cjs`
- `backend/src/auth/web-ceremonies/bff-mfa.pglite.spec.ts`
- `backend/src/auth/web-ceremonies/ceremony-provider.port.ts`
- `backend/src/auth/web-ceremonies/dto/web-ceremony-mfa.dto.ts`
- `backend/src/auth/web-ceremonies/elevation-ceremony.controller.ts`
- `backend/src/auth/web-ceremonies/elevation-proof.helper.ts`
- `backend/src/auth/web-ceremonies/gotrue-mfa-provider.helper.ts`
- `backend/src/auth/web-ceremonies/mfa-binding.store.ts`
- `backend/src/auth/web-ceremonies/mfa-ceremony.helper.spec.ts`
- `backend/src/auth/web-ceremonies/mfa-ceremony.helper.ts`
- `backend/src/auth/web-ceremonies/mfa-replay-receipt.helper.ts`
- `backend/src/auth/web-ceremonies/web-ceremonies.runtime.ts`
- `docs/audit/bff-mfa-assurance-2026-11-19.md`
- `supabase/migrations/20261119210000_bff_mfa_session_binding.sql`
