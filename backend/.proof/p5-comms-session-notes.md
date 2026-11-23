P5 communication bounded worker result: partial

Initial counter output:
UNPROVEN FR-016 BP-BLUEPRINT-0060-R03-AC-001,BP-BLUEPRINT-0296-R02-AC-001,BP-BLUEPRINT-0479-R02-AC-001,BP-COMMS-REPORT-001,BP-COMMS-REPORT-AC-001
UNPROVEN FR-022
UNPROVEN FR-023
UNPROVEN FR-024
UNPROVEN FR-025
UNPROVEN FR-026 BP-COMMS-BLOCK-001,BP-COMMS-EMERGENCY-001,BP-COMMS-PREFERENCE-001,BP-COMMS-PROVIDER-CHANNEL-001,BP-COMMS-READ-ACK-001,BP-COMMS-REPORT-001,BP-GLOBAL-AC-013
FEATURE09 [26, 20, 0, 0, 22]

FR-026 change:
ReleaseControlService resolves communication requirement rows from the stored manifest's exact operation ids and the compiled catalogue configuration. Real activation and rollback preconditions consult communicationRowCells, and DENIED receipts include COMMUNICATION_GLOBAL_AC_PENDING. No communication binding is added to the production catalogue and no operation is enabled.

Proof command (run from backend):
npx jest --runTestsByPath src/communication/communication-activation.row-proof-w15-feature-09.spec.ts --maxWorkers=3 --modulePaths /Users/milto/Projects/BrightPath-runtime/work/w-p5-comms-20261122/node_modules/.pnpm/tslib@2.8.1/node_modules

Logs:
fr026-baseline.log: Tests:       1 passed, 1 total
fr026-runtime-guard-removed.log: Tests:       1 failed, 1 total
fr026-restored.log: Tests:       1 passed, 1 total

Mutation: replace ReleaseControlService's manifest-operation-to-communication-row resolution with an empty rows array. The real service still refuses for its other trust gates, but the expected communication-specific refusal is absent and the test fails. The original resolution was restored before the passing run.

Module/validation command:
npx jest communication release-control common/validation common/release-global-ac.spec.ts --maxWorkers=3 --modulePaths /Users/milto/Projects/BrightPath-runtime/work/w-p5-comms-20261122/node_modules/.pnpm/tslib@2.8.1/node_modules
fr026-modules.log: Test Suites: 213 passed, 213 total
fr026-modules.log: Tests:       2441 passed, 2441 total

The explicit modulePaths points to an already installed tslib package: default Jest resolution failed with Cannot find module 'tslib' from 'release-control/release-control.service.ts'. No dependency or lockfile was modified.

Typecheck commands:
npx tsc -p tsconfig.build.json --noEmit
fr026-typecheck.log: FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
fr026-typecheck.log: TYPECHECK_EXIT=134

NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit
fr026-typecheck-8gb.log: TYPECHECK_EXIT=2
The latter log retains all diagnostics; no full typecheck PASS is claimed. Diagnostics include missing generated Prisma members and nullable scope mismatches outside the edited files. No generated client or schema was modified.

Counter after change:
FEATURE09_AFTER [26, 21, 0, 0, 22]
Counter inputs/outputs: p5-credit-session-before.json and p5-credit-session-after.json.
This is row-title credit, not canonical backend verification or release approval.

FR-016 remains NOT_PROVEN. No FR-016 title was credited or implementation altered.
Inspection of backend/prisma/schema.prisma found organization_id absent on conversations, conversation_messages, conversation_participants and comm_message_reports. The existing capability source denies by default. A safe historical school backfill needs an authoritative mapping, not the current reporter's or creator's potentially changed school. ADR-006 forbids guessing how to split ambiguous legacy scope, and feature-09 says prototype data is not migrated automatically.

Owner question:
Which authoritative historical mapping should bind each legacy conversation/report to one leaf school for the FR-016 additive backfill? Should ambiguous/unmapped legacy conversations remain quarantined pending an operator-reviewed mapping? The feature spec and Blueprint require school isolation but do not supply that mapping.

FR-022 through FR-025 remain untouched spec gaps under the CTO scope update.
No migrations were authored or applied; migration RLS/Prisma validation gates are not claimed.
