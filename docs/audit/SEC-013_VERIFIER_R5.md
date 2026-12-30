# SEC-013 verifier correction, round 5

## Authority and scope

The worker's 2026-12-07 CTO ruling requires stored payee identity before both
initial and linked payroll snapshot hashes, and a structural portal CSV sink
rule. This is local implementation/diagnostic evidence, not canonical backend
closure, code convergence, release approval, or a server-backed integration run.
No API DTO/controller, generated client, database migration, or live system is
changed by this correction.

## Payee identity

`PayrollRunRepository.resolveMembers` resolves each reference with explicit
tenant, organization and employee predicates and returns the database's ID.
`PayrollRunService.createRun` and `sourceChange` use those resolved members
before freezing or comparing snapshots. All reference shapes are validated
before starting lookups; malformed input retains the earlier no-query behavior.
`createRunRoot` independently resolves again in the write transaction and
refuses a member whose identity differs from the stored ID. The cohort column
and `hydrateMembers` retain that same ID. Account contents are not rewritten.

The HTTP regression in `payroll-fr-027.spec.ts` uses real Nest routing/services
and the existing fixture-backed Prisma repository. A separate Node process runs
real PGlite PostgreSQL `$1::uuid::text` conversion (via an unnested array), so
lookup and insertion doubles reproduce PostgreSQL UUID spelling rather than
inventing a lowercase string transformation. The test creates an uppercase-ID
run, calculates it, proves a spelling-only source change is a no-op, creates a
linked change, calculates that successor, and checks both hydrated identities.
It is explicitly not a server-backed PostgreSQL integration test.

Red:
`NODE_OPTIONS=--experimental-vm-modules npx jest --runTestsByPath src/staff/payroll/payroll-fr-027.spec.ts --maxWorkers=2 -t 'HTTP uppercase'`
failed at the calculation request with
`expected 201 "Created", got 500 "Internal Server Error"` and
`PAYEE_RED_EXIT=1`. The final test loads PGlite outside Jest's VM, so it needs
no experimental Node flag.

Green: the same HTTP case without the experimental flag returned
`PAYEE_GREEN_EXIT=0`. The complete FR-027 and hostile-payee specs returned
`Tests:       41 passed, 41 total` and `PAYEE_RESTORED_GREEN_EXIT=0`.

Mutation: returning `member.payeeAccountId` instead of the resolved `payee.id`
from `resolveMembers` made the HTTP regression fail with `PAYEE_MUTANT_EXIT=1`.
The transaction's independent identity check refuses the bad freeze before it
can persist. The mutation was restored immediately.

## Payroll/finance identifier-hash sweep

This is a source-bound inventory, not a claim that all money/idempotency
builders have independent UUID round-trip test coverage. The CTO explicitly
permits listing other spelling-sensitive builders rather than expanding this
patch to every finance workflow. Listed candidates are not silently certified as
fixed. Original identifier text is not globally lowercased: many references are
opaque, case-sensitive TEXT rather than UUIDs.

| Builder / source                                                                                                 | Identity and disposition                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `staff/payroll/payroll-cohort.ts` (`freezeCohort`, `detectSourceChange`, `openLinkedVersion`)                    | Payee UUID is now resolved before both entry paths. Employee, employment-version, compensation-version, user and input references persist as TEXT (`schema.prisma` payroll cohort models); preserve their spelling.                                                           |
| `staff/payroll/payroll-run-persist.helper.ts` (`ensureRuleSet`, snapshot digest)                                 | Rule-set document is hashed and stored as JSON and hydrated from that exact document. Its organization reference is not reconstructed from the UUID index column. Run IDs are server-generated; parent IDs come from hydrated runs.                                           |
| `staff/payroll/payroll-calculation.ts`, `payroll-documents.ts`, `payroll-payslip.repository.ts`                  | Calculation/payslip IDs and lines come from resolved or hydrated runs. Rule IDs/source refs persist as TEXT. Bank exports hash sealed bytes, not a reconstructed UUID request.                                                                                                |
| `staff/payroll/payroll-corrections.ts` (`requestDigest`)                                                         | Digest includes correction kind and delta net, not a client UUID.                                                                                                                                                                                                             |
| `finance/finance-statement-digest.helper.ts` (`statementSourceVersion`)                                          | Full database-returned rows are hashed; stored identifiers are already canonical.                                                                                                                                                                                             |
| `finance/finance-statement-digest.helper.ts` (`statementCohortId`), caller `finance-student-statement.helper.ts` | Listed spelling-sensitive candidate: `studentId` is supplied separately from stored invoice/payment membership; authorization IDs and tenant identity also participate. A UUID spelling variant may change the cohort identity. Not changed or independently reproduced here. |
| `finance/payment-reversal-core.helper.ts` (`paymentReversalDigest`)                                              | Payment UUID is already lowercased in the request digest.                                                                                                                                                                                                                     |
| `finance/requisition-create.helper.ts` (`payloadHash`)                                                           | Listed candidate: organization identity participates in the request hash. Hash is retained for replay comparison, not reconstructed by hydration. The caller's identity provenance must be retained when adding UUID-variant coverage.                                        |
| `finance/provider-money-messages-identity.helper.ts` (`digestInputs`), `provider-operation-submit.helper.ts`     | Listed candidate: organization/payer IDs and opaque account/recipient/obligation references enter the effect digest. Do not lowercase opaque provider references; stored-UUID resolution needs workflow-specific coverage.                                                    |
| `finance/restricted-fund-allocation.helper.ts` (allocation/correction request digests)                           | Listed candidate: request body and correction `allocationId` are hashed with their supplied spelling. Stored digest replay is not the payroll rehydration failure, but alias-equivalent request behavior remains a separate test target.                                      |
| `finance/bulk-invoice-idempotency.helper.ts` (`bulkInvoiceRequestId`, `resolveBulkInvoiceRequestId`)             | Listed candidate: tenant/student/year/term/fee identities form a deterministic UUID. Fee IDs come from provided fee rows; the other arguments retain caller spelling.                                                                                                         |
| `finance/legacy-reconciliation-allocation.helper.ts` (`legacyAllocationIntentId`)                                | Listed candidate: tenant, settlement and obligation IDs enter the deterministic intent. Settlement lookup returns its stored ID; obligation identity is still an explicit argument.                                                                                           |
| `finance/legacy-refund-delegation.helper.ts` (request/decision intents), `legacy-refund-request.helper.ts`       | Request uses the resolved settlement ID plus tenant and an opaque operation key. Decision helper accepts `refundId`; listed for stored-ID provenance/UUID-alias coverage, not changed here.                                                                                   |
| `finance/legacy-settlement-delegation.helper.ts` (`legacySettlementIntentId`)                                    | Tenant plus settlement kind and opaque receipt reference; preserve reference spelling. No hydrated client-UUID column is used to reconstruct this digest.                                                                                                                     |
| `finance/payment-edit-disposition.helper.ts` (deterministic status-correction ID)                                | Listed candidate: tenant/payment/refused-correction IDs are string inputs to the UUID builder; verify their stored-ID provenance when adding variant tests.                                                                                                                   |
| `finance/mobile-money-receipt.helper.ts` (`mobileMoneyReceiptId`)                                                | Provider plus payment ID form a deterministic notification UUID. Listed identity-provenance candidate; no payroll snapshot hydration is involved.                                                                                                                             |
| `finance/stripe-refund.util.ts`                                                                                  | Hash is of the opaque operation ID; payment ID is outside the hash in the provider idempotency key. Preserve operation-key spelling.                                                                                                                                          |
| `finance/finance-reminder-delivery.helper.ts`                                                                    | Recipient hash is contact data, not UUID identity. Dispatch/request/legacy keys include tenant and invoice IDs; listed spelling/provenance candidates, not snapshot hydration fixes.                                                                                          |
| `finance/provider-operation-dispatch.helper.ts`                                                                  | Hash is of a provider token, not a client-supplied UUID. No identifier canonicalization change.                                                                                                                                                                               |

## Structural CSV invariant

`buildCsv` is the shared text producer over `encodeCsvCell`; existing row and
fixed-template entry points delegate to it. Export builders now supply cell rows
to that producer rather than constructing encoded row fragments locally. The
guard checks CSV Blob/File content, data-URL payloads, CSV-named download
helpers and CSV-export clipboard content. It accepts only a direct approved
producer binding or a same-function preceding `const` initialized by one. Helper
returns, wrapper calls, aliases, mutable variables, ternaries and shadow
bindings are rejected. Historical raw-join/shadow-binding canaries remain. No
file ignore list, baseline, threshold or ratchet was added or relaxed.

Backend artifacts are parsed into cells plus their quoting/line-ending format,
then passed through the same producer. The producer requires byte equality to
the original artifact, refusing unsafe or changed content rather than silently
invalidating the server's content address. UTF-8 chunk decoding is streaming and
fatal on invalid bytes. Exact artifact tests include CRLF, LF, a BOM, quoted
embedded CRLF, empty fields, large decimal text and the bank preamble.

Red:
`node --test --test-name-pattern='hostile sink' scripts/check-portal-csv-encoding.test.mjs`
returned `CSV_RED_EXIT=1` with all three helper-return/wrapper/ternary probes
failing their guard assertions. Each probe also executes the hostile serializer
and proves that a single input cell becomes two columns.

Green: the complete guard battery returned `ℹ pass 47`, `ℹ fail 0` and
`CSV_STRUCTURAL_EXIT=0`. Focused portal CSV tests returned
`Tests  228 passed (228)` and `PORTAL_CSV_FOCUSED_EXIT=0`. The expanded
migration/import/export battery returned `Tests  150 passed (150)` and
`PORTAL_MIGRATION_RESTORED_EXIT=0`.

Mutation: removing the Blob sink check caused all three hostile sink cases to
fail again, returning `CSV_SINK_MUTANT_EXIT=1`. The rule was restored
immediately; this is expected-red mutation evidence, not a passing gate.

Existing assertions were retained. The generic download utility's append/remove
fixture uses `test.txt` instead of an external `test.csv` URL so it does not
encode an unapproved CSV export path; its assertions and intent are unchanged.
Import File fixtures now call the shared producer. Unrelated formatting changes
were removed after running Prettier; no test or lint/type suppression was added.

Final-tree gate results and the single commit are reported by the worker's
command-backed completion report. Those results must not be inferred from the
intermediate receipts above.
