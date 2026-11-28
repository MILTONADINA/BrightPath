# Row close: feature 05 FR-013 (BFF ceremony values from configuration)

Date: 2026-11-28. Branch: `feature/rowclose-05-ceremony-config-20261128`.
Spec: `features/feature-05-auth-ceremonies.md`.

## FR-013 (BP-IDENTITY-RECOVERY-001)

Kind: (a). The documents fully specify the missing behaviour, including the
variable names.

### Sentences relied on

- `features/feature-05-auth-ceremonies.md:155`: "Release-1 ceremony values are
  the approved profile values only: recovery link 1800 s, setup link 259200 s
  (equal to the 72 h invitation expiry), 3 issuances per account and purpose
  per 3600 s, 3 claim attempts, 3 verifications per 900 s; they are
  configuration, calibrated only on staging measurements, never code defaults."
- `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:662`
  (AUTH-CEREMONY-LIFETIMES): "Values, which are those already exercised by the
  two-instance real-PostgreSQL proof: BFF_RECOVERY_LINK_SECONDS=1800;
  BFF_SETUP_LINK_SECONDS=259200 (equal to the 72-hour invitation expiry so the
  two clocks never disagree); BFF_CEREMONY_ISSUE_WINDOW_SECONDS=3600 with
  BFF_CEREMONY_ISSUE_LIMIT=3 (per account, per purpose);
  BFF_CEREMONY_CLAIM_ATTEMPTS=3; BFF_VERIFICATION_WINDOW_SECONDS=900 with
  BFF_VERIFICATION_LIMIT=3." and "never setup above the invitation expiry".
- `features/feature-21-identity-relationships.md:147` (FR-025): lifetimes and
  budgets "read through the validated config module, never hard-coded; a test
  MUST fail if a code constant duplicates any of them."
- BLUEPRINT.md: FR-013 cites no BP-BLUEPRINT id; `grep` for the ceremony
  values/calibration in `BLUEPRINT.md` finds nothing, so the owner decision is
  the source of the values and names.

### What was built

- `backend/src/auth/web-ceremonies/ceremony-limits.config.ts` (new):
  `loadWebCeremonyLimits(env)` reads `BFF_RECOVERY_LINK_SECONDS` and reuses
  `parseIdentityCeremonyConfig` (`identity/identity-ceremony.config.ts`) for
  `BFF_SETUP_LINK_SECONDS`, `BFF_CEREMONY_ISSUE_LIMIT`,
  `BFF_CEREMONY_ISSUE_WINDOW_SECONDS`, `BFF_CEREMONY_CLAIM_ATTEMPTS`,
  `BFF_VERIFICATION_LIMIT`, `BFF_VERIFICATION_WINDOW_SECONDS` (and its
  cross-check that the setup link never outlives
  `BFF_INVITATION_EXPIRY_SECONDS`). Missing/malformed/out-of-range -> null.
  No default. `linkLifetimeMs(ceremony, limits)` moved here.
- `ceremony-catalogue.ts`: the seven link/budget fields and the old
  `linkLifetimeMs` removed from `CEREMONY_LIMITS` (provider attempt, TOTP
  step, enrolment pending and max factors remain; they are not FR-013 values).
- `ceremony-link.store.ts`, `ceremony-budget.store.ts`: constructors take the
  configured limits (`WebCeremonyLimits | null`); with null every operation
  refuses with the generic `AUTH.CEREMONY.UNAVAILABLE` before any database
  call (fail closed). Recovery request stays identity-opaque: the detached
  issue path records `STORAGE_UNAVAILABLE` and the response is unchanged.
- `web-ceremonies.runtime.ts`: loads the limits once from the env and passes
  them to both stores.
- Unit specs updated to inject limits; new `ceremony-limits.config.spec.ts`.

Behaviour change to note: a deployment with `BFF_CEREMONIES_ENABLED=true` but
without the AUTH-CEREMONY-LIFETIMES variables now refuses recovery/setup links
and MFA/elevation verification (generic 503) instead of using code values.
The owner decision requires those variables to be set wherever ceremonies are
enabled.

### Proof test

`backend/src/auth-ceremonies/fr-013-ceremony-values-row.spec.ts`:
"BP-IDENTITY-RECOVERY-001 FR-013: the auth-ceremonies and BFF web-ceremony
recovery and setup paths apply exactly the configured link lifetimes, issuance
budget per account and purpose, claim attempts and verification budget, with
no code default". It drives `createWebCeremoniesRuntime` (only Prisma faked)
with the approved env and a different env, and asserts the link lifetimes,
issue window and limit, claim-attempt bound and verification budget equal the
configured values; then five invalid configurations refuse with no
transaction, no link lookup and no budget row. NOT_PROVEN removed.

### Mutation results (run in this session)

- M1 link store expiry from a constant instead of `linkLifetimeMs(ceremony, limits)`: `Tests: 1 failed, 1 total`.
- M2 budget store `count > 3` instead of `count > verifyLimit`: `Tests: 1 failed, 1 total`.
- M3 link store claim predicate `lt: 3` instead of `lt: claimAttempts`: `Tests: 1 failed, 1 total`.
- M4 budget store code default when unconfigured: `Tests: 1 failed, 1 total` (first attempt survived because the fake `create` returned undefined; the test was fixed to give a working fake and to assert zero budget rows, then re-run).
- M5 link store code default when unconfigured: `Tests: 1 failed, 1 total`.
- Restored: `Tests: 1 passed, 1 total`.

### What the CTO must regenerate

Nothing: no controller, DTO, route or migration changed, so `backend/openapi.json`
and `backend/operation-catalogue.json` are unaffected.

### Open questions

- Two env-var vocabularies remain for the same values: feature 34's
  `SECURITY_PARAMETER_ENV` names `BFF_CEREMONY_RECOVERY_LINK_SECONDS` and
  `BFF_CEREMONY_SETUP_LINK_SECONDS`, while AUTH-CEREMONY-LIFETIMES (and this
  change) use `BFF_RECOVERY_LINK_SECONDS` and `BFF_SETUP_LINK_SECONDS`. Which
  names does the security profile compare? Answer A (owner-decision names):
  feature 34's catalogue keys must be renamed in a separate change. Answer B
  (feature 34 names): the owner decision and this reader must be changed.
- The staging calibration ceilings in AUTH-CEREMONY-LIFETIMES (recovery up to
  3600, claim attempts up to 5, verification never above 5 per 15 minutes) are
  not enforced by this reader; only the setup <= invitation rule is. Should the
  reader refuse values outside those ceilings? Yes requires adding them as
  validated bounds; No leaves them to profile evidence review.

## Follow-up 1 (2026-11-28): every local stack carries every setting the reader requires

Defect of the commit above (HIGH for the staging journeys): the reader fails
closed when a setting is absent, and `BFF_RECOVERY_LINK_SECONDS` was set nowhere
under `deploy/` (`git grep -l BFF_RECOVERY_LINK_SECONDS -- deploy` printed
nothing), so password recovery refused on the staging and self-host stacks.
The other seven names were written only by the staging generator; the base
`docker-compose.yml` passed none of them, so the self-host and practice stacks
could not configure any of them, and the existing INV-VERIFY-095 test
(`backend-env-passthrough.test.mjs`) already failed at the parent commit with
`not passed by docker-compose.yml: BFF_RECOVERY_LINK_SECONDS`.

Values, each from AUTH-CEREMONY-LIFETIMES
(`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:662`), which gives a
value for every one (no ceiling had to stand in for a value):
"BFF_RECOVERY_LINK_SECONDS=1800; BFF_SETUP_LINK_SECONDS=259200 (equal to the
72-hour invitation expiry so the two clocks never disagree);
BFF_CEREMONY_ISSUE_WINDOW_SECONDS=3600 with BFF_CEREMONY_ISSUE_LIMIT=3 (per
account, per purpose); BFF_CEREMONY_CLAIM_ATTEMPTS=3;
BFF_VERIFICATION_WINDOW_SECONDS=900 with BFF_VERIFICATION_LIMIT=3." and "The
invitation's own expiry stays 72 hours." (BFF_INVITATION_EXPIRY_SECONDS=259200).

What changed:

- `ceremony-limits.config.ts` exports `WEB_CEREMONY_ENV`, the one map of every
  name the reader requires (`BFF_RECOVERY_LINK_ENV` plus a spread of
  `IDENTITY_CEREMONY_ENV`). A unit test proves the map equals exactly the set
  whose removal makes the reader return null.
- `staging/gen-staging-bff-env.sh` writes `BFF_RECOVERY_LINK_SECONDS=1800`.
- `docker-compose.yml` passes all eight names to the backend value-less;
  `.env.example` (the template `generate-secrets.sh` turns into the self-host and
  practice `.env`) sets the eight approved values.
- `docker-compose.staging.yml` resets those eight base entries with
  `!reset null`. Measured with `docker compose config` on throwaway copies: a
  value-less base entry overrides `env_file` (it rendered `FOO: null` while the
  env file held `FOO=1`), and with `!reset null` the staging render showed
  `BFF_RECOVERY_LINK_SECONDS: "1800"` from the generated bff.env even with a
  conflicting `.env`; the base-only render took the `.env` value.
- README: the staging settings paragraph names all eight with values.
- Tests (no new `*.test.mjs` file, because gate [71] fails on a test file
  `scripts/ci-local-gates.sh` does not name and `scripts/` is outside this
  change's lanes): `tests/ceremony-reader-env.mjs` (helper) reads the names
  from the reader's exported map, following the spread into
  `identity-ceremony.config.ts`, and refuses a vacuous scan.
  `synthetic-seed.test.mjs` runs the generator and fails when any required name
  is absent or not a positive integer, and when the staging overlay does not
  reset a generated name the base passes. `backend-env-passthrough.test.mjs`
  fails when compose does not pass a name value-less, `.env.example` does not
  set it, or the README does not name it. Against the parent commit's deploy
  files these tests fail (`absent from the generated bff.env:
  BFF_RECOVERY_LINK_SECONDS`, `not named in deploy/selfhost/README.md:
  BFF_RECOVERY_LINK_SECONDS`); with the change: `ℹ pass 39`, `ℹ fail 0`.

## Follow-up 2 (2026-11-28): validated bounds (CTO decision under the owner's delegation; deny by default)

Answers the second open question above: yes. Decision lines relied on
(`OWNER_DECISIONS_2026-10-07.md:662`, AUTH-CEREMONY-LIFETIMES): "Staging may
move only these, and only on measurements: recovery up to 3600 if p95 delivery
time to Gmail, Outlook and the school's own mailboxes exceeds 10 minutes;
claim attempts up to 5 if more than 5 percent of first-time setups burn a link
on provider rejection; never setup above the invitation expiry; never
verification above 5 per 15 minutes."

`ceremony-limits.config.ts` `WEB_CEREMONY_BOUNDS`:

- `BFF_RECOVERY_LINK_SECONDS` at most 3600 ("recovery up to 3600").
- `BFF_CEREMONY_CLAIM_ATTEMPTS` at most 5 ("claim attempts up to 5").
- `BFF_VERIFICATION_LIMIT` at most 5 and `BFF_VERIFICATION_WINDOW_SECONDS` at
  least 900 ("never verification above 5 per 15 minutes": a limit of 5 counted
  over a shorter window would admit more than 5 in some 15 minutes, so the
  window floor is part of that same bound).
- `BFF_SETUP_LINK_SECONDS` never above `BFF_INVITATION_EXPIRY_SECONDS`: the
  existing identity-reader cross-check, now a boot refusal here.
- No bound for `BFF_CEREMONY_ISSUE_LIMIT`, `BFF_CEREMONY_ISSUE_WINDOW_SECONDS` or
  `BFF_INVITATION_EXPIRY_SECONDS`: the decision states no ceiling for them, so
  none is added (see open question below).

Behaviour: an ABSENT value still yields null (the stores refuse with the
generic 503, unchanged). A PRESENT value that is zero, not an integer, above
30 days, or outside its bound now refuses at boot: `loadWebCeremonyLimits`
throws `WebCeremonyConfigError` (a `BffConfigError`, like the runtime's other
boot refusals) whose `variable` and message name only that variable, never its
value or a neighbour's; `createWebCeremoniesRuntime` therefore throws before
any store exists. A present invalid value is refused even when another value
is absent.

Test changes, each an input or outcome change, no assertion removed:
`ceremony-limits.config.spec.ts` moves the zero / fractional / above-30-days /
setup-outlives-invitation cases from "returns null" to "refuses at boot,
naming only <variable>" and adds the bound cases and the at-bound acceptance;
`fr-013-ceremony-values-row.spec.ts` moves its above-30-days and
setup-outlives-invitation inputs from the null list (now 3 cases) to a
boot-refusal list (5 cases: those two plus recovery 3601, claim attempts 6,
verification 6) asserting the named variable and zero Prisma calls, and its
"other" configuration uses a 1800 s verification window instead of 600 s (4
per 600 s would exceed 5 per 15 minutes and is now refused).

Mutation results (run in this session):

- M1 `recoveryLinkSeconds` bound removed: `Tests:       4 failed, 18 passed, 22 total`.
- M2 the `max` comparison removed (claim attempts and verification limit
  ceilings): `Tests:       5 failed, 17 passed, 22 total`.
- M3 the verification-window floor removed (config spec only): `Tests:       1 failed, 20 passed, 21 total`.
- Restored (byte-identical, `cmp`): `Tests:       22 passed, 22 total`.

Open question (not decided here): the identity reader
(`identity/identity-ceremony.config.ts`, invitation issue and contact-change
proof) reads `BFF_CEREMONY_CLAIM_ATTEMPTS` / `BFF_VERIFICATION_LIMIT` without
these bounds; and "Staging may move only these" could be read as fixing the
issuance values at 3 per 3600 s. Should both readers enforce one bound table,
and should the issuance values be pinned? Yes for either needs an owner or CTO
call; this change bounds only what the decision states as a bound.

## Follow-up 3 (2026-11-28): one vocabulary

Answers the first open question above with Answer A (decision: the owner
decision's names are canonical). Feature 34's `SECURITY_PARAMETER_ENV`
(`backend/src/common/session-custody/security-profile.helper.ts`) now maps
`bff.ceremony.recovery_link_seconds` to `BFF_RECOVERY_LINK_SECONDS` and
`bff.ceremony.setup_link_seconds` to `BFF_SETUP_LINK_SECONDS`, the names
AUTH-CEREMONY-LIFETIMES records and the reader reads. The catalogue keys
(`bff.ceremony.*`) are unchanged. `features/feature-34-session-custody.md`
names neither old variable (its abuse-limits text at line 175 gives values and
`BFF_CEREMONY_ISSUE_LIMIT` / `BFF_CEREMONY_CLAIM_ATTEMPTS`, already the shared
names), so no requirement text changed.

Sweep: after the change `git grep -n
"BFF_CEREMONY_RECOVERY_LINK_SECONDS\|BFF_CEREMONY_SETUP_LINK_SECONDS"` finds
only the two lines of this record's earlier open question (kept as the
historical question; no code, config or reader accepts either name).

Proof: `security-profile.helper.spec.ts` "FR-004: the BFF ceremony keys compare
the variables the ceremony reader reads" asserts the four `bff.ceremony.*`
entries equal the reader's `WEB_CEREMONY_ENV` names and that no backend `.ts`
source holds a retired name. Before the rename it failed (`Received`
`"BFF_CEREMONY_RECOVERY_LINK_SECONDS"`, `"BFF_CEREMONY_SETUP_LINK_SECONDS"`);
after it `src/common/session-custody`: `Tests:       171 passed, 171 total`.

## Verification of the three follow-ups (run in this session)

- `npx tsc --noEmit -p tsconfig.build.json`: exit 0.
- `npx jest src/auth src/identity src/common/security-content --maxWorkers=3`:
  `Tests:       2 failed, 4632 passed, 4634 total` under host load; the two
  failures are the FR-026 refusal-timing p95 tests
  (`identity-feature-21-invitation-rows.spec.ts`,
  `identity-FR-026-timing.spec.ts`), which this change does not touch. Run
  alone: `Tests:       8 passed, 8 total` and `Tests:       4 passed, 4 total`.
- prettier and `npx eslint --max-warnings=0` on the changed backend files: clean.
- Deploy tests (touched files plus the other node-only ones):
  `ℹ tests 57`, `ℹ pass 57`, `ℹ fail 0`.
- `row-gaps-v2.py 05`: `rows not credited: 0`.
- Assertion-free spec ratchet: `assertion-free spec blocks: 2384 (baseline 2384)`, `PASS`.
- `gitleaks git --redact --log-opts "origin/dev..HEAD"`: `no leaks found`.
- Not completed here: `deploy/selfhost/tests/regression.sh` (stopped by this
  session's command timeout) and the Semgrep ratchet (did not finish within the
  timeout); neither is claimed.
