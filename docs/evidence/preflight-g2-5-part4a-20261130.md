# G2.5 part 4a public-route evidence, 2026-11-30

Verdict: PARTIAL. PROPOSED: awaiting CTO review.

Scope: the nine public routes assigned to part 4a of the G2.5 enumeration
(`backend/src/auth/public-surface-enumeration.json`). Proofs live in
`backend/src/auth/public-surface-part4a.G25.spec.ts`. Product code is unchanged.
Three findings keep their tests red. The route census does not yet accept this
proof file (see Blocker B-1).

## Route to proof

Result lines are per-test statuses from
`npx jest --runInBand --testPathPatterns 'public-surface-part4a' --json`
(backend/, 2026-11-30 run, 13 tests).

| Route | Test title | Result | Writes asserted |
| --- | --- | --- | --- |
| POST /api/v1/auth/web-session/login | anonymous/wrong/expired/foreign: known and unknown identifiers get the same refusal; only a known identity records its login attempt | PASSED | Unknown identity: none. Known, wrong/expired/foreign credential: exactly `$queryRaw public.bff_begin_login`, `values[0]` = the server-derived user id (permitted: BFF_SESSION_STORAGE_SPEC.md:98-101). Known anonymous (empty password): none (DTO refusal). |
| POST /api/v1/auth/web-session/refresh | refresh refuses an absent, unknown, expired and foreign handle with one body and zero writes | PASSED | None. Anonymous (no cookie) is refused by the intake gate with 401 AUTH.SESSION.REQUIRED; unknown, expired and foreign handles reach the service and get one identical 401 body. |
| POST /api/v1/auth/web-session/logout | logout answers 401 without a cookie and, for an unknown or ended handle, the same 204 with one recorded revoke keyed to the presented handle | PASSED | One recorded statement, `$queryRaw public.bff_revoke_session`, keyed to the digest of the presented handle. See Open point O-2. |
| POST /api/v1/auth/web-session/provider/start | start: every ceremony is disabled; anonymous, foreign-origin and same-origin requests get the disabled refusal and record nothing | PASSED | None. Same-origin request answers 404 before any statement. |
| POST /api/v1/auth/web-session/provider/callback | callback: a state that names no attempt records nothing; a state that names a live or expired attempt records exactly its invalidation | PASSED | Unnamed state: none. Named state (live or expired): exactly `bff_ceremony_attempts.updateMany` (attempt invalidation; basis is BLUEPRINT candidate SOURCE-BP-CAND-0112, see Open point O-3). Same 404 body in all cases. |
| POST /api/v1/auth/web-session/recovery/start | recovery/start answers the identical accepted body for known and unknown addresses and records no write (finding G25-P4a-001) | FAILED | Unknown address: none. Known address: `$executeRaw.raw`, `bff_ceremony_links.updateMany`, `bff_ceremony_links.create`. Red: see G25-P4a-001. |
| POST /api/v1/auth/web-session/recovery/complete | absent, unknown, expired and foreign-origin links: one generic refusal and no write; the foreign-origin link is invalidated (finding G25-P4a-002) | FAILED | Absent, unknown, expired: none. Foreign-origin: `bff_ceremony_links.updateMany` (invalidation). Red: see G25-P4a-002. Throttle metadata (`long`, 10, 60000) passes in its own test. |
| POST /api/v1/auth/web-session/setup/complete | setup/complete anonymous, wrong and unknown-invitation: one generic refusal and no write | PASSED | None. A known invitation with a wrong contact address is covered by a second test, which also passes: identical refusal, one read, no write. |
| POST /api/v1/auth/setup/complete | auth/setup/complete wrong token: the only permitted write is the source-scoped budget (finding G25-P4a-003) | FAILED | Anonymous (no Origin): none. Wrong token: `INTO public.auth_abuse_budgets` for scope `setup:verify-token` and for scope `setup:verify-source`. Red: see G25-P4a-003. |

## Findings (tests kept red; product code not changed)

FINDING G25-P4a-001: POST /api/v1/auth/web-session/recovery/start writes a
recovery-link artifact for a known address. The response is identical for known
and unknown addresses (202, same body). The unknown-address path writes nothing,
so the database write is observable per address. The CTO ruling admits a write
only for an attempt counter or a denial audit row, and a recovery link is
neither. Whether issuing the link is the intended effect is for the CTO to decide.
Source: `backend/src/auth/web-ceremonies/recovery-ceremony.helper.ts:95-100`
(`startRecovery` detaches `issueAndDeliver` only for existing accounts);
`backend/src/auth/web-ceremonies/ceremony-link.store.ts:60-100` (`issue`:
advisory lock, supersede `updateMany`, `create`).

FINDING G25-P4a-002: POST /api/v1/auth/web-session/recovery/complete, presented
with a live link minted for another origin, invalidates that link
(`bff_ceremony_links.updateMany`) before answering the generic refusal. Anyone who
holds the token can therefore kill the link pre-authentication. The write is not an
audit row or attempt counter. Source:
`backend/src/auth/web-ceremonies/ceremony-link.store.ts:142-143` (origin mismatch
calls `invalidate`); `ceremony-link.store.ts:224-226` (`invalidate`).

FINDING G25-P4a-003: POST /api/v1/auth/setup/complete, for an unknown token,
charges the verification budget keyed by the digest of the caller's token
(`setup:verify-token`) as well as the source ceiling (`setup:verify-source`). The
token-keyed counter is scoped by caller input, which the CTO ruling forbids. The
source ceiling is server-scoped and is the only write the ruling admits. Source:
`backend/src/auth-ceremonies/recovery-completion.service.ts:80-88` (`charge` with
`${purpose}:verify-token` and `${purpose}:verify-source`);
`backend/src/auth-ceremonies/auth-abuse-budget.service.ts:58` (`INSERT INTO
public.auth_abuse_budgets`).

## Doubles and what this file does not prove

- Prisma: the recording port from `public-surface-recording.G25.spec-helper.ts`.
  Raw statements are answered from explicit rules; a statement without a rule
  fails the proof. `$transaction` callbacks run against the same recording port,
  so their statements are recorded.
- Identity provider: a fetch double that answers 200 only for the known address.
  The token validator is a stub.
- The durable password-login budget guard (`PasswordLoginBudgetGuard`) and the
  abuse-budget service are admitted by override. Their own contracts are not
  proven here.
- Refresh expiry: `bff_read_session` filters idle and absolute expiry in SQL
  (`supabase/migrations/20260906020000_durable_bff_sessions.sql:105-110`). The
  expired-handle case therefore models the SQL result (no row). The TypeScript
  path does not check expiry itself.
- Writes are classified by SQL text, because the recorder counts every
  `$queryRaw` as a call.
- Provider start and callback are proven only in their disabled configuration
  (no adapter). An enabled ceremony is not covered.

## Open points for CTO review

- O-1 (Blocker B-1 below): the census proof-name rule.
- O-2: `logout` with an unknown handle records one `bff_revoke_session` call.
  The function writes no row for a digest with no history
  (`supabase/migrations/20260906020000_durable_bff_sessions.sql:176`). The proof
  treats it as the session-end call, not as a write. Classify it under the
  ruling.
- O-3: the provider-callback invalidation of a named attempt cites a BLUEPRINT
  candidate (`docs/architecture/blueprint-reviews/2026-09-13/a-independent.json:19868`),
  not a controlled specification. The CTO should confirm that basis.
- O-4: `auth/setup/complete` and the throttle metadata: the release guard is
  admitted through the process environment (`BFF_WEB_SESSION_ENABLED`,
  `BFF_CEREMONIES_ENABLED`). The proof sets those values for its duration.

## Blocker B-1: census rejects the mandated file name

`backend/src/auth/public-surface-census.G25.spec.ts` requires every proof file
to match `^public-surface-[a-z-]+\.G25\.spec\.ts$`. The mandated name
`public-surface-part4a.G25.spec.ts` contains a digit, so that test fails:

    Expected pattern: /^public-surface-[a-z-]+\.G25\.spec\.ts$/
    Received string:  "public-surface-part4a.G25.spec.ts"

The census test that checks for unproven public operations also still fails,
because other routes remain unproven. The rule was not loosened, because that
would weaken an existing gate. The CTO must either allow digits in the rule or
rename the file. Census run: `npx jest --runInBand --testPathPatterns 'public-surface-census'`,
result `Tests:       2 failed, 2 passed, 4 total`.

## Command results (2026-11-30, backend/)

- `NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'public-surface-part4a'`:
  `Tests:       3 failed, 10 passed, 13 total` (failing: G25-P4a-001, -002, -003)
- `npx tsc --noEmit -p tsconfig.json 2>&1 | grep -c "public-surface-part4a"`: `0`
  (the project-wide tsc exits 1 from pre-existing errors in other files; none is in this file)
- `npx eslint src/auth/public-surface-part4a.G25.spec.ts`: exit 0, no output
- `npx prettier --check src/auth/public-surface-part4a.G25.spec.ts`:
  `All matched files use Prettier code style!`

## CTO rulings (2026-12-01 00:10 CST): the three findings and the blocker are closed, no product change

- G25-P4a-001 (recovery/start writes a link for a known address): the route's specified effect, as ruled for
  G25-P4b-002. Server-scoped to the account that owns the address, pre-tenant ceremony table, identical 202 body for
  an unknown address. The test asserts exactly the three calls for the known address and none for the unknown one.
- G25-P4a-002 (a live link presented from another origin is invalidated): accepted. Only a caller holding the real
  secret token can cause it; it burns that one pre-tenant link (fail closed: a token seen off its origin is treated as
  leaked) and answers the same generic refusal. The test asserts that single update and no write for the absent,
  unknown and expired shapes. Spec gap: no clause states this rule yet; a clause is owed with the batch (SDD NEW-CLAUSE).
- G25-P4a-003 (token-keyed verification budget): accepted as an attempt counter with a server-defined scope name; it
  bounds guesses against one link and cannot be aimed at a tenant. The test asserts the whole write trace: two budget
  inserts and the link's own attempt-count update.
- B-1: the census file-name rule now allows digits (`public-surface-[a-z0-9-]+.G25.spec.ts`).
- O-2 (logout with an unknown handle calls bff_revoke_session, which writes no row): the session-end call, not a write.

Result after the rulings: `Tests: 13 passed, 13 total` (`--testPathPatterns 'public-surface-part4a'`).
