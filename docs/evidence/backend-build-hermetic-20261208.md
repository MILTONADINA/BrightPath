# Backend-only build hermeticity — 2026-12-08

## Scope and acceptance

Bounded local implementation of INV-VERIFY-138, supporting INV-VERIFY-037 and
INV-SEC-145. This is not staging, hosted admission, production approval or a
canonical full-suite receipt. No application configuration or credentials were
read, no stack was started and no deployment or migration was applied.

| Requirement | Implementation | Falsifier / verification |
| --- | --- | --- |
| Build-owned guards ship inside backend | `backend/scripts/check-first-release-no-edge.mjs`; inward repository wrapper | Original backend-context Docker failure, followed by real image rebuild |
| No missing guard becomes success | Artifact verifier still spawns the guard and rejects spawn error/nonzero status | Existing guard suite retains all five cases, including legacy refusal mutations |
| Cheap backend-context proof | `scripts/check-backend-build-hermetic.mjs` copies the context without workspace dependencies or dist | Actual verifier mutated back to its outside spawn exits 1 |
| Gate and test discovery | Gate `[6]`, eight-case `node_test_floor` registration (the script-test registry discovers this form) | `scripts/script-tests-registered.test.mjs` and wiring checks |

The cheap proof statically resolves build verifier targets. It deliberately does
not simulate package installation, execute arbitrary verifier code or replace
the emitted-module graph checks. Backend package ownership is checked against
package.json and package-lock.json; actual installation is exercised by Docker.
Unsupported Docker-ignore syntax is rejected, not approximated silently.

## Same-clause sweep

Count for the requested build-path summary: one escaping install/build/start
reference found, one fixed. The remaining repository-only utilities below are
explicitly outside those paths, not unreported build defects.

| Boundary / location | Verdict |
| --- | --- |
| `backend/package.json:9-15,30` | Postinstall uses backend Prisma; build uses Nest plus the two local verifiers; start variants use Nest or dist/main. No parent-relative dependency. Swagger export delegates to the same local build. |
| `backend/scripts/verify-build-artifact.js:125` | FIXED: `../../scripts/check-first-release-no-edge.mjs` escaped backend. Spawn now resolves the adjacent implementation. Missing/nonzero guard still fails the build. |
| `backend/scripts/check-first-release-no-edge.mjs` | Backend-owned implementation resolves `../package.json` and `../src` relative to itself. The TypeScript dependency remains backend-declared. Repository wrapper imports inward and preserves the test exports. |
| `backend/scripts/verify-build-catalogue.js:204-245` | Local catalogue and computed dist modules only. Catalogue source labels beginning `backend/src/` are converted to local dist paths, not read from a parent checkout. |
| `backend/Dockerfile.selfhost:15-27,32-51` | Every COPY source is backend-relative. Prisma schema/config precede both installs; guards enter via COPY . .; runtime receives dist, package, local catalogue and production dependencies. No change needed. |
| `backend/prisma.config.ts:8` and `backend/prisma/schema.prisma:1` | Schema and default generated client stay inside backend/dependency tree. No migration command was run. |
| `backend/vercel.json:3-9` | Install/build commands use backend files. Hosted release-root verification adds local scripts and compiled modules. includeFiles names only backend-relative bundle inputs. Signed release-root provisioning remains a separate owner prerequisite; it is not bypassed. |
| `backend/scripts/hosted-release-root.mjs:7-10,110-121` and `.cjs:36-64,98-102` | Shipping adapter, measured inputs, release-root and compiled authority helpers all resolve under backend. No change needed. |
| `backend/api/index.js:9-12` | Both relative requires stay inside backend: shipping adapter and compiled serverless entry. |
| `backend/src/privacy-rights/crash-route-template.helper.ts:31-36` | From either src/privacy-rights or dist/privacy-rights, two parent steps reach backend/operation-catalogue.json, which the image ships. |
| `backend/src/release-authority/production-boot-probe.helper.ts:88-93,110,169-177` | Same local catalogue; TCB file reads stay within dist (including sibling common modules). Protected file paths are owner-supplied runtime inputs, not repository dependencies. |
| `backend/src/queues/processors/report.processor.ts:167,265` | Local writable uploads/reports under backend cwd, not parent file reads. |
| `backend/src/common/full-platform-coverage-claims.scan.ts:37-41,157-173` | Repo-parent default exists only for acceptance loaders. Usage sweep finds those loaders only in its spec; production service imports the I/O-free response scanner. Not a build/start file dependency. |
| `backend/src/common/surface-repo-conformance.helper.ts:71-92,528` | Repository ascent is acceptance-only; consumers are its spec/fs spec/repo-contract test. No production import. Local baseline read does not escape backend. |
| `backend/src/common/graph-offline-recovery-register.helper.ts:14-20` | Backend-local acceptance fixtures, imported only by tests; no parent path. |
| `backend/src/common/country-profiles/evidence-records.cli.ts:428` | cwd is for the explicit evidence CLI, not an install/build/start hook. |
| `backend/src/**` PGlite runners and `auth/native-session-mutations.cjs` | Test-only subprocess/preload utilities; not TypeScript production modules or startup imports. Their repository replay dependencies do not enter this build closure. |

Repository-only scripts with explicit outside references, not invoked by install,
build, start, Docker or Vercel:

- `backend/scripts/export-workflow-contract.ts:19`: writes repository documentation for the explicit export command, not build.
- `backend/scripts/emit-release-artifact-observation.mjs:45`: imports repository catalogue tooling for the explicit observation command.
- `backend/scripts/department-acceptance-report.ts:35`: repository acceptance reporter.
- `backend/scripts/fix_admin_role.js:6` and `.ts:7`: explicit administrative utilities reference parent environment configuration; not executed or changed.
- `backend/scripts/confirm_email.ts:10`, `verify_roles.ts:10`, `test_login.js:6`: explicit administrative/diagnostic utilities; not executed or changed.
- `backend/scripts/verify_students_crud.ts:6`, `verify_edge_cases.ts:8`: explicit diagnostic utilities; not executed or changed.

Other package commands (test/coverage, seed, API inventory and release observation)
are not installation, build or startup hooks. They do not justify extending the
backend image context to the whole repository.

## Executed integration evidence

Unmodified real context:

    Error: Cannot find module '/scripts/check-first-release-no-edge.mjs'
    FAIL: first-release no-Edge build guard

Fixed real context, throwaway tag `bp-job-backend-hermetic:0a7baa9069`:

    PASS: first-release no-Edge guard (7869 modules scanned)
    PASS: backend build artifact is complete (7858 source modules, 7858 emitted modules, 28771 local edges)
    PASS: operation catalogue matches the built artifact (sha256:1ab3771d1dbb7f630e9f96ab4cdd36fdff9275082006dae8021bfa503ba9357f count=3317 built_routes=2907 withheld=326); receipt dist/operation-catalogue.build.json
    DOCKER_BUILD_EXIT=0
    Untagged: bp-job-backend-hermetic:0a7baa9069

The same local `npm run build` returned `NPM_BUILD_EXIT=0`. The original no-Edge
suite returned five passes and `EDGE_TEST_EXIT=0`. The hermeticity mutation
reported `MUTATION: original outside spawn rejected; exit=1`.

## Decisions taken and limits

- Keep the guard authoritative and move its implementation, rather than widening
  Docker context or weakening the no-Edge check (INV-SEC-145 / INV-VERIFY-138).
- Keep root exports and the existing five-test floor intact. Register the new
  eight-case suite through gate `[6]`, which the script-tests registry parses.
- Allocate INV-VERIFY-138: highest INV-VERIFY heading on origin/dev was 118,
  plus the task-authorized collision offset of 20. Add only clause lines to the
  invariant spec; do not format it.
- Use one final commit, as required by the worker rules and the final explicit
  one-commit instruction, rather than the earlier suggested three-commit split.
- No controller/DTO/schema change: OpenAPI regeneration is not part of the fix.
- Full backend/portal/Flutter suites: NOT RUN (orchestrator). Focused script
  tests, the actual build and the required repository checks are local evidence,
  not a full-suite or release-readiness claim.

Rollback is a revert of the single implementation commit; the outside-path
mutation is the recurrence detector. Any future hosted signing or staging
rehearsal remains an owner/orchestrator action.
