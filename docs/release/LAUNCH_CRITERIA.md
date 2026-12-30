# Launch criteria

The owner's definition of "deployment-ready" (goal set 2026-12-07, wording
unchanged). It is met only when all six hold on ONE frozen `dev` commit.

| #   | Criterion (owner's wording)                                                                                                                                                         | How it is checked                                                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `scripts/ci-local-gates.sh` ends `GATES: ALL PASS` and the canonical backend receipt is current                                                                                     | On the frozen commit: `node scripts/canonical-backend-verification.mjs run`, then `bash scripts/ci-local-gates.sh`, then `node scripts/canonical-backend-verification.mjs check`         |
| 2   | No open High or Critical finding in the security ledger, every fix merged with its attack test and retested on rebuilt staging                                                      | `docs/security/FINDINGS_LEDGER_SUMMARY.md` shows no open High or Critical row, each fixed row names its fix commit and attack test, and a retest sweep is recorded for the frozen commit |
| 3   | Two consecutive attack rounds on rebuilt staging with no open High or Critical                                                                                                      | Two dated round records naming the frozen commit, each with zero open High or Critical findings                                                                                          |
| 4   | All journeys recorded on rebuilt staging                                                                                                                                            | The journey manifest for the frozen commit: recorded equals expected                                                                                                                     |
| 5   | One hosted deployment runbook from an empty project to a working first school, rehearsed from zero on a throwaway stack                                                             | `docs/deployment/HOSTED_RUNBOOK.md` and a rehearsal record under `docs/evidence/` that reaches the first-school acceptance smoke (step 14 of 16)                                         |
| 6   | Every item that is not deployment-only is closed or listed with its exact status; deployment-only items and owner-only acts (signatures, iPhone, accounts) are listed for the owner | The owner-acts list and the open-items list issued with the frozen commit                                                                                                                |

## State when this file was first committed (2026-12-10)

Criteria met on `dev` (`53729fe36c`): 0 of 6.

1. No full run on the current `dev` commit; the last commit with a full pass is
   `e2d354b94c`.
2. No finding is open at High or Critical; the retest sweep on a frozen commit
   has not been run.
3. No counted attack round has been run.
4. No journey is recorded on a frozen commit.
5. The latest rehearsal reached step 11 of 16
   (`docs/evidence/hosted-runbook-rehearsal-20261210-b.md` on the next batch);
   the first school was not reached.
6. The lists have not been issued.

The mapping of these criteria to the rows of
`docs/release/V1_PREFLIGHT_EVIDENCE.md`, with the rows that are outside launch
scope and where the owner agreed to that, is not written yet.
