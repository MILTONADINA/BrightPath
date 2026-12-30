/**
 * BPA-DEPARTMENT-ACCEPTANCE CI wrapper (feature 12, FR-006; API Requirements
 * "CI invocation"). Owning clause: INV-VERIFY-091
 * (docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md).
 *
 * Prints the department acceptance verdict table, one structured JSON line per
 * row and the per-verdict / per-missing-category summary, then exits:
 *   0  report-only mode (default), or blocking mode with every targeted row EVIDENCED
 *   1  blocking mode and a row targeted for admission is not EVIDENCED
 *   2  malformed input (typed error code and row key only; no table)
 *
 * Usage (from the repository root or backend/):
 *   npx ts-node backend/scripts/department-acceptance-report.ts \
 *     [--rows <rows.json>] [--evidence <evidence.json>] \
 *     [--mode=report-only|blocking] [--page=<n>]
 *
 * --rows holds DepartmentAtomicRowInput[] and --evidence holds EvidenceItem[]
 * as JSON; relative paths resolve against the repository root. Each row names
 * the exact commits of its D3/D4 change (`implementation_refs`); the
 * implementation authors are read from those commits with git, never from the
 * file (FR-005). With no --rows the
 * row set is empty and the "nothing to check" message is printed. The register
 * is always docs/product/PRODUCT_REQUIREMENT_REGISTER.csv.
 *
 * Node plus a read-only `git show`: no database, no network, no environment
 * variables, no secrets.
 * All logic lives in src/common/graph-department-acceptance-report-runner.ts.
 */
import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { isAbsolute, resolve } from 'path';
import { gitCommitIdentitySource } from '../src/common/graph-department-acceptance-identity.helper';
import { runDepartmentAcceptanceCli } from '../src/common/graph-department-acceptance-report-runner';

const REPO_ROOT = resolve(__dirname, '..', '..');

const readText = (path: string): string =>
  readFileSync(isAbsolute(path) ? path : resolve(REPO_ROOT, path), 'utf8');

const runGit = (args: readonly string[]): string =>
  execFileSync('git', [...args], { cwd: REPO_ROOT, encoding: 'utf8' });

const result = runDepartmentAcceptanceCli(
  process.argv.slice(2),
  readText,
  gitCommitIdentitySource(runGit),
);
process.stdout.write(`${result.stdout}\n`);
process.exitCode = result.exitCode;
