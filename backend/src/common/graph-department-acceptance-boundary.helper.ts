/**
 * BPA-DEPARTMENT-ACCEPTANCE FR-005: the D3/D4 implementation boundary of a row.
 *
 * `implementation_authors` is "taken from the commit/receipt identities of the
 * D3/D4 change" (features/feature-12-department-acceptance.md FR-005). The
 * D3/D4 change of a row is the change the graph's D3/D4 tasks for the row's
 * requirement declare: "The task catalogue is the graph's authority" (same
 * file, C5), and that catalogue is `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`.
 * This helper reads the declared `write_paths` of every D3 and D4 task that
 * names the requirement, so a commit named by a row can be bound to that
 * boundary: a commit that changes none of those paths is not the row's own
 * D3/D4 change.
 *
 * Pure: the catalogue text is passed in; no file system, network, database,
 * environment or clock. Normative clause: INV-VERIFY-091.
 */
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';

/** The graph task catalogue the CI report reads (repository-relative). */
export const DEPARTMENT_ACCEPTANCE_TASKS_PATH =
  'docs/product/PRODUCT_DEVELOPMENT_TASKS.json';

/** The graph packages whose change a row's implementation authors come from. */
export const IMPLEMENTATION_PACKAGES: readonly string[] = Object.freeze([
  'D3',
  'D4',
]);

/** Requirement id to the sorted, unique D3/D4 write paths declared for it. */
export type ImplementationBoundaries = ReadonlyMap<string, readonly string[]>;

function malformed(problem: string): never {
  throw new DomainException(
    ErrorCode.VALIDATION_DEPARTMENT_ACCEPTANCE_MALFORMED_INPUT,
    `Malformed department acceptance input at tasks: ${problem}`,
    { row_key: 'tasks', problem },
  );
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function stringTable(tables: Record<string, unknown>, name: string): string[] {
  const table = tables[name];
  if (!Array.isArray(table) || !table.every((v) => typeof v === 'string')) {
    malformed(`tables.${name} must be an array of strings`);
  }
  return table;
}

function lookup(
  table: readonly string[],
  index: unknown,
  name: string,
): string {
  if (
    typeof index !== 'number' ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= table.length
  ) {
    malformed(`${name} index ${String(index)} is not in tables`);
  }
  return table[index];
}

/**
 * Parse the catalogue into the D3/D4 boundary of every requirement. Missing or
 * unparsable catalogue text, or a task whose indices do not resolve, is
 * malformed input named `tasks` (fail closed: nothing is resolved).
 */
export function parseImplementationBoundaries(
  tasksJson: string | null,
): ImplementationBoundaries {
  if (tasksJson === null) malformed('task catalogue is missing');
  let parsed: unknown;
  try {
    parsed = JSON.parse(tasksJson);
  } catch {
    malformed('task catalogue is not valid JSON');
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.tasks)) {
    malformed('task catalogue must hold a tasks array');
  }
  if (!isRecord(parsed.tables)) malformed('task catalogue has no tables');
  const paths = stringTable(parsed.tables, 'paths');
  const requirements = stringTable(parsed.tables, 'requirements');
  const boundaries = new Map<string, Set<string>>();
  for (const task of parsed.tasks as unknown[]) {
    if (!isRecord(task)) malformed('every task must be an object');
    if (!IMPLEMENTATION_PACKAGES.includes(String(task.package))) continue;
    const { requirement_ids: reqIds, write_paths: writes } = task;
    if (!Array.isArray(reqIds) || !Array.isArray(writes)) {
      malformed(`${String(task.id)} needs requirement_ids and write_paths`);
    }
    const written = writes.map((i) => lookup(paths, i, 'write_paths'));
    for (const index of reqIds) {
      const id = lookup(requirements, index, 'requirement_ids');
      const set = boundaries.get(id) ?? new Set<string>();
      for (const path of written) set.add(path);
      boundaries.set(id, set);
    }
  }
  return new Map(
    [...boundaries].map(([id, set]) => [id, Object.freeze([...set].sort())]),
  );
}
