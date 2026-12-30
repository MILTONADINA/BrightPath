/**
 * BPA-DEPARTMENT-ACCEPTANCE CI report runner (FR-006, API Requirements
 * "CI invocation").
 *
 * Pure logic behind `backend/scripts/department-acceptance-report.ts`: it takes
 * the command-line arguments and a file reader, and returns the text to print
 * and the exit code. No database, no network, no environment, no clock.
 *
 * Normative clause: INV-VERIFY-091 (docs/architecture/specs/
 * PLATFORM_INVARIANTS_SPEC.md). Spec: features/feature-12-department-
 * acceptance.md (FR-006; Screen Requirements report states; Observability &
 * Operations logs and metrics; Rollout "report-only vs blocking").
 *
 * Exit codes: 0 when nothing blocks; 1 only in blocking mode when a row
 * targeted for admission is not EVIDENCED; 2 for malformed input (the typed
 * error code and row key are printed, and no verdict table).
 */
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  AcceptanceVerdict,
  DepartmentAtomicRow,
  EvidenceItem,
  assertDepartmentAcceptance,
  departmentAcceptanceExitCode,
  parseDepartmentAcceptanceRegister,
  renderDepartmentAcceptanceReport,
  summariseDepartmentAcceptance,
} from './graph-department-acceptance-policy-helper';
import {
  DEPARTMENT_ACCEPTANCE_TASKS_PATH,
  parseImplementationBoundaries,
} from './graph-department-acceptance-boundary.helper';
import {
  NO_IMPLEMENTATION_IDENTITY_SOURCE,
  resolveDepartmentRows,
  type DepartmentAtomicRowInput,
  type ImplementationIdentitySource,
} from './graph-department-acceptance-identity.helper';

/** The register every run reads (repository-relative). */
export const DEPARTMENT_ACCEPTANCE_REGISTER_PATH =
  'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv';

export const DEPARTMENT_ACCEPTANCE_MODES = Object.freeze([
  'report-only',
  'blocking',
] as const);
export type DepartmentAcceptanceMode =
  (typeof DEPARTMENT_ACCEPTANCE_MODES)[number];

/** Exit code for malformed input, distinct from a blocking verdict (1). */
export const DEPARTMENT_ACCEPTANCE_MALFORMED_EXIT_CODE = 2;

export interface DepartmentAcceptanceArgs {
  readonly rows: string | null;
  readonly evidence: string | null;
  readonly mode: DepartmentAcceptanceMode;
  readonly page: number;
}

export interface DepartmentAcceptanceReportInput {
  readonly registerCsv: string;
  /**
   * JSON text of DepartmentAtomicRowInput[]; null means no rows are proposed.
   * Each row names its D3/D4 commits; it never carries its authors (FR-005).
   */
  readonly rowsJson: string | null;
  /** JSON text of EvidenceItem[]; null means no evidence was supplied. */
  readonly evidenceJson: string | null;
  readonly mode: DepartmentAcceptanceMode;
  readonly page?: number;
  /**
   * Reads the implementation authors from each row's commits (FR-005). The
   * default resolves nothing, so a proposed row is refused as malformed.
   */
  readonly identitySource?: ImplementationIdentitySource;
  /**
   * JSON text of the graph task catalogue (DEPARTMENT_ACCEPTANCE_TASKS_PATH):
   * the D3/D4 write paths each named commit must change (FR-005). Read only
   * when rows are proposed; missing then means malformed input `tasks`.
   */
  readonly tasksJson?: string | null;
}

export interface DepartmentAcceptanceRunResult {
  readonly stdout: string;
  readonly exitCode: 0 | 1 | 2;
}

function malformed(rowKey: string, problem: string): never {
  throw new DomainException(
    ErrorCode.VALIDATION_DEPARTMENT_ACCEPTANCE_MALFORMED_INPUT,
    `Malformed department acceptance input at ${rowKey}: ${problem}`,
    { row_key: rowKey, problem },
  );
}

function flagValue(
  argv: readonly string[],
  i: number,
  name: string,
): [string, number] {
  const arg = argv[i];
  if (arg.startsWith(`${name}=`)) return [arg.slice(name.length + 1), i];
  const next = argv[i + 1];
  if (next === undefined || next.startsWith('--'))
    malformed('arguments', `${name} needs a value`);
  return [next, i + 1];
}

/** Parse `--rows <path> --evidence <path> --mode=<mode> --page=<n>`. */
export function parseDepartmentAcceptanceArgs(
  argv: readonly string[],
): DepartmentAcceptanceArgs {
  let rows: string | null = null;
  let evidence: string | null = null;
  let mode: DepartmentAcceptanceMode = 'report-only';
  let page = 1;
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i].split('=')[0];
    if (!['--rows', '--evidence', '--mode', '--page'].includes(name)) {
      malformed('arguments', `unknown argument ${name}`);
    }
    const [value, last] = flagValue(argv, i, name);
    i = last;
    if (value === '') malformed('arguments', `${name} needs a value`);
    if (name === '--rows') rows = value;
    else if (name === '--evidence') evidence = value;
    else if (name === '--mode') {
      if (!(DEPARTMENT_ACCEPTANCE_MODES as readonly string[]).includes(value)) {
        malformed('arguments', `unknown mode ${value}`);
      }
      mode = value as DepartmentAcceptanceMode;
    } else {
      if (!/^[1-9]\d*$/.test(value))
        malformed('arguments', '--page must be a positive integer');
      page = Number(value);
    }
  }
  return { rows, evidence, mode, page };
}

function parseJsonArray<T>(text: string | null, label: string): T[] {
  if (text === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    malformed(label, 'file is not valid JSON');
  }
  if (!Array.isArray(parsed)) malformed(label, 'file must hold a JSON array');
  return parsed as T[];
}

/** One structured line per row: no test anchors, no test source text. */
function rowLogLine(v: AcceptanceVerdict): string {
  return JSON.stringify({
    event: 'department_acceptance.row',
    catalogue_operation_id: v.catalogue_operation_id,
    verdict: v.verdict,
    missing_categories: v.reasons
      .filter((r) => r.code === 'MISSING_ADVERSE_CATEGORY')
      .map((r) => r.subject),
  });
}

const typedErrorLine = (ex: DomainException): string => {
  const rowKey = ex.details?.row_key;
  return `${ex.code} ${typeof rowKey === 'string' ? rowKey : ''}`;
};

function isMalformed(err: unknown): err is DomainException {
  return (
    err instanceof DomainException &&
    err.code === ErrorCode.VALIDATION_DEPARTMENT_ACCEPTANCE_MALFORMED_INPUT
  );
}

/** Compute the verdict report from in-memory inputs (FR-006, INV-VERIFY-091). */
export function runDepartmentAcceptanceReport(
  input: DepartmentAcceptanceReportInput,
): DepartmentAcceptanceRunResult {
  try {
    const register = parseDepartmentAcceptanceRegister(input.registerCsv);
    const inputs = parseJsonArray<DepartmentAtomicRowInput>(
      input.rowsJson,
      'rows',
    );
    const rows: DepartmentAtomicRow[] = resolveDepartmentRows(
      inputs,
      input.identitySource ?? NO_IMPLEMENTATION_IDENTITY_SOURCE,
      inputs.length === 0
        ? new Map()
        : parseImplementationBoundaries(input.tasksJson ?? null),
    );
    const evidence = parseJsonArray<EvidenceItem>(
      input.evidenceJson,
      'evidence',
    );
    const verdicts = assertDepartmentAcceptance(rows, evidence, register);
    const summary = summariseDepartmentAcceptance(verdicts);
    const stdout = [
      renderDepartmentAcceptanceReport(verdicts, input.page ?? 1),
      '',
      ...verdicts.map(rowLogLine),
      JSON.stringify({
        event: 'department_acceptance.summary',
        mode: input.mode,
        ...summary,
      }),
    ].join('\n');
    const exitCode =
      input.mode === 'blocking' ? departmentAcceptanceExitCode(verdicts) : 0;
    return { stdout, exitCode };
  } catch (err) {
    if (!isMalformed(err)) throw err;
    return {
      stdout: typedErrorLine(err),
      exitCode: DEPARTMENT_ACCEPTANCE_MALFORMED_EXIT_CODE,
    };
  }
}

/**
 * The whole CLI: parse arguments, read the register plus the optional rows and
 * evidence files through `readText`, derive each row's implementation authors
 * from its commits through `identitySource`, bound to the D3/D4 write paths
 * of the task catalogue (FR-005), and run the report. A file that cannot be
 * read is malformed input named by its role (register, rows or evidence).
 */
export function runDepartmentAcceptanceCli(
  argv: readonly string[],
  readText: (repoRelativeOrAbsolutePath: string) => string,
  identitySource: ImplementationIdentitySource = NO_IMPLEMENTATION_IDENTITY_SOURCE,
): DepartmentAcceptanceRunResult {
  try {
    const args = parseDepartmentAcceptanceArgs(argv);
    const read = (path: string | null, label: string): string | null => {
      if (path === null) return null;
      try {
        return readText(path);
      } catch {
        return malformed(label, 'file cannot be read');
      }
    };
    return runDepartmentAcceptanceReport({
      registerCsv: read(
        DEPARTMENT_ACCEPTANCE_REGISTER_PATH,
        'register',
      ) as string,
      rowsJson: read(args.rows, 'rows'),
      evidenceJson: read(args.evidence, 'evidence'),
      mode: args.mode,
      page: args.page,
      identitySource,
      tasksJson:
        args.rows === null
          ? null
          : read(DEPARTMENT_ACCEPTANCE_TASKS_PATH, 'tasks'),
    });
  } catch (err) {
    if (!isMalformed(err)) throw err;
    return {
      stdout: typedErrorLine(err),
      exitCode: DEPARTMENT_ACCEPTANCE_MALFORMED_EXIT_CODE,
    };
  }
}
