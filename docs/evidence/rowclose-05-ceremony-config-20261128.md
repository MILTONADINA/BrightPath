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
