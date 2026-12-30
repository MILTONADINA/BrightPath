# SEC-013 — payroll payee references and spreadsheet serialization

## Scope and rules

This is local implementation evidence for SEC-013, not a dev merge, release,
canonical backend receipt or activation approval. Payroll remains subject to its
existing profile/admission gates. No verification operation, migration or
provider integration is introduced.

Feature 29 FR-003 requires export bytes to bind the approved payroll, account
and currency cohort and protected payee projection. FR-005/006 require a frozen
employee/payee cohort and linked versions for source changes. INV-SEC-004
forbids treating a client-selected identifier as authority. INV-SEC-126 adds the
sink-specific literal-cell rule; SECURITY_SPEC section 1.4 requires contextual
output encoding rather than rewriting opaque identifiers. INV-VERIFY-013 owns
the same-shape sweep.

## Cause and correction

The prior bank generator interpolated employee id, payeeAccountId and
accountMask straight into comma/newline-delimited bytes. The length-bounded DTO
admitted CR, LF, commas, quotes and formula triggers. Freeze also encrypted the
supplied payeeAccountId into a newly created account, rather than resolving a
reference. Hydration then substituted decrypted bank data into that identifier
field.

Freeze and linked-version persistence now resolve every supplied reference
against an existing payroll_payee_accounts row using tenant, employer school,
employee and exact id. Malformed UUIDs are refused before a PostgreSQL cast.
Every missing or out-of-scope reference yields the same 404 NOT_FOUND; the
transaction retains no run, linked successor, invalidation or export on refusal.
No payee is created by freeze. The frozen cohort retains the existing account
id, not plaintext bank details. Bank rendering separately resolves that same row
and opens its sealed bank details only to derive the mask.

Each textual bank row cell uses the shared spreadsheet neutralizer, followed by
CSV quoting for commas, CR/LF and quotes. Exact validated net money is
unchanged. The shared neutralizer additionally covers LF and whitespace-hidden
formula operators, so the existing general CSV and XLSX paths receive the same
fix. Ordinary bank rows keep their existing serialization. The bytes are hashed
only after encoding, and identical input still produces identical bytes and
digest.

The payroll sweep covered its bank-file adapter, export service, persistence,
hydration and sealed-payee reads. Hydration and sealed-payee retrieval now
refuse an account belonging to another employee before returning any projection.
Payroll has no separate XLSX serializer; the shared export formatter is
exercised with hostile employeeId, payeeAccountId and accountMask values in both
CSV and XLSX.

## Attack and mutation evidence

All Jest invocations use --runTestsByPath and --maxWorkers=3. The new attack
spec is backend/src/staff/payroll/payroll-payee-injection.spec.ts. It uses
ExcelJS's actual CSV parser and XLSX reader to check logical dimensions and
literal cells, not newline counting. XLSX reader XML newline normalization is
explicitly bound in its expected value; CSV retains the exact CR/LF text inside
a quoted cell.

The first run, before production edits, printed:

    Tests:       26 failed, 7 passed, 33 total
    SEC013_RED_EXIT=1

It demonstrated extra rows/columns, unneutralised formulas and accepted foreign
or injected payee references. Subsequent cases add legitimate-reference custody
and malformed-UUID pre-query checks.

One guard at a time was removed, its focused attack run failed, and the guard
was restored before the next mutation:

| Removed control                              | Observed command output line         |
| -------------------------------------------- | ------------------------------------ |
| Bank CSV quoting                             | SEC013_MUTATION_CSV_QUOTING_EXIT=1   |
| Broadened shared formula-trigger recognition | SEC013_MUTATION_FORMULA_EXIT=1       |
| Payee lookup tenant predicate                | SEC013_MUTATION_TENANT_EXIT=1        |
| Payee lookup school predicate                | SEC013_MUTATION_SCHOOL_EXIT=1        |
| Payee lookup staff predicate                 | SEC013_MUTATION_STAFF_EXIT=1         |
| Exact account-id predicate                   | SEC013_MUTATION_REFERENCE_EXIT=1     |
| Malformed UUID pre-query refusal             | SEC013_MUTATION_UUID_EXIT=1          |
| Hydration staff relationship                 | SEC013_MUTATION_HYDRATE_EXIT=1       |
| Sealed-payee staff relationship              | SEC013_MUTATION_SEALED_PAYEES_EXIT=1 |

The mutation command form was:

    cd backend
    npx jest --runTestsByPath src/staff/payroll/payroll-payee-injection.spec.ts --maxWorkers=3 --testNamePattern='<target>'

Targets respectively were 'bank file contains hostile payee text', 'hostile
payee text at spreadsheet sinks', 'refuses tenant payee', 'refuses school
payee', 'refuses staff payee', 'refuses missing payee', 'malformed payee
identifiers', 'export rechecks' and 'export rechecks'. Each command recorded the
actual Jest exit code; the surrounding shell expected 1, not success of the
insecure mutant.

## Existing assertions and fixture changes

Existing fixtures now seed existing scoped accounts, rather than depending on
freeze to create an account from arbitrary text. Late-hire and changed-payee
fixtures seed the account that a legitimate caller must reference. Bounded and
paginated read fixtures supply the employee ownership column now checked.

Existing assertions encoded the unsafe identifier/plaintext conflation:

- backend/src/staff/payroll/payroll-fr-027.spec.ts:157,160: member/snapshot
  payeeAccountId equals plaintext PAYEE_ACCOUNT -> equals the supplied existing
  account reference. All sealed-at-rest and no-plaintext assertions remain.
- backend/src/staff/payroll/payroll-run-hydrate.helper.cov.spec.ts:142: hydrated
  payeeAccountId equals 'acct-plain' -> equals 'pa-1', the referenced account
  row id. The matching frozen digest fixture uses that reference.

No existing assertion was deleted or skipped. No threshold, baseline, exception
or ratchet was lowered. No controller or DTO schema changed; the OpenAPI
freshness check verifies the unchanged wire schema.

## Separate requirement gap: verified-payee writer

Feature 29, Key Entities, states verbatim:

> **Payee account**: protected bank details (encrypted), verified and
> effective-dated.

Feature 17 FR-015 states:

> the system MUST ensure that people, employment, accounts and payees are linked
> only by explicit proof.

Feature 17's API table names 'Record verified linkage' at POST /hr/linkages. Its
existing employment-relationships-linkage.service.ts refuses the
employment_payee kind because no payee record exists in that feature. The
payroll model has a nullable verified_at, but the payroll application has no
operation to write verification. This fix does not invent that writer, auto-mark
accounts verified or introduce a guard that makes legitimate payroll impossible
without an owner-defined workflow. Test-only seed records deliberately retain
verified_at: null to distinguish scoped-reference protection from verification.
CTO activation precondition (2026-12-07): payroll payment export stays DISABLED
in every release profile until an owner-approved account-capture workflow records
a verified, effective-dated account under dual control. One staff member enters
the account; a different staff member with the payroll-approval capability
confirms it. Changes take effect from a date, never retroactively. This round
does not build or approve that workflow; test-only sandbox fixtures are not a
release profile or activation evidence. Verified/effective-dated eligibility
remains open.

Pre-existing snapshots created under the former plaintext-as-id interpretation
are not silently converted into newly trusted account references. Such snapshots
fail closed if their stored cohort digest does not match the actual reference
projection. The CTO confirms there is no production data: BrightPath has not
launched, so there is nothing to recover or retain in custody. Local and staging
data are re-seeded, not converted into trusted references. The permanent legacy
snapshot test in payroll-payee-injection.spec.ts confirms that both generation
and retrieval refuse a plaintext-as-identifier cohort hash before any new export
or disclosure receipt; the existing hydration integrity guard is retained.

## Verification boundary

The final worker report quotes the restored focused/module test run, typecheck,
changed-file zero-warning ESLint, spec traceability, tenancy ratchet, OpenAPI
breaking/freshness/response-schema checks and commit receipt from this session.
The full backend suite and canonical coverage/receipt are reserved for the
central runner by the job instructions; these local tests do not replace them.
