/**
 * BPA-DEPARTMENT-ACCEPTANCE FR-005: parsing the graph task catalogue into the
 * D3/D4 implementation boundary of each requirement. Test-only ids and paths.
 */
import { DomainException } from './errors/domain.exception';
import {
  IMPLEMENTATION_PACKAGES,
  parseImplementationBoundaries,
} from './graph-department-acceptance-boundary.helper';
import {
  FIXTURE_D3_PATH,
  FIXTURE_D4_PATH,
  FIXTURE_REQUIREMENT,
  fixtureTasksJson,
} from './graph-department-acceptance.fixtures';

function problemOf(tasksJson: string | null): unknown {
  try {
    parseImplementationBoundaries(tasksJson);
  } catch (err) {
    expect(err).toBeInstanceOf(DomainException);
    const ex = err as DomainException;
    expect(ex.code).toBe('VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT');
    expect(ex.details).toMatchObject({ row_key: 'tasks' });
    return ex.details?.problem;
  }
  return 'no error';
}

const catalogue = (tasks: unknown, tables: unknown = {}): string =>
  JSON.stringify({ tasks, tables });

const TABLES = { paths: ['p0', 'p1'], requirements: ['R-1', 'R-2'] };

describe('FR-005 D3/D4 implementation boundary', () => {
  it('only D3 and D4 tasks contribute, paths sorted and unique, per requirement', () => {
    expect(IMPLEMENTATION_PACKAGES).toEqual(['D3', 'D4']);
    expect(Object.isFrozen(IMPLEMENTATION_PACKAGES)).toBe(true);
    const boundaries = parseImplementationBoundaries(fixtureTasksJson());
    expect([...boundaries]).toEqual([
      [FIXTURE_REQUIREMENT, [FIXTURE_D4_PATH, FIXTURE_D3_PATH]],
    ]);
    const two = parseImplementationBoundaries(
      catalogue(
        [
          { id: 'a', package: 'D3', requirement_ids: [1], write_paths: [1] },
          { id: 'b', package: 'D5', requirement_ids: [0], write_paths: [0] },
          { id: 'c', package: 'D4', requirement_ids: [0, 1], write_paths: [0] },
        ],
        TABLES,
      ),
    );
    expect(two.get('R-1')).toEqual(['p0']);
    expect(two.get('R-2')).toEqual(['p0', 'p1']);
  });

  it.each([
    [null, 'task catalogue is missing'],
    ['{', 'task catalogue is not valid JSON'],
    ['[]', 'task catalogue must hold a tasks array'],
    [JSON.stringify({ tasks: {} }), 'task catalogue must hold a tasks array'],
    [JSON.stringify({ tasks: [] }), 'task catalogue has no tables'],
    [
      catalogue([], { paths: [1], requirements: [] }),
      'tables.paths must be an array of strings',
    ],
    [
      catalogue([], { paths: [] }),
      'tables.requirements must be an array of strings',
    ],
    [catalogue([null], TABLES), 'every task must be an object'],
    [
      catalogue([{ id: 't', package: 'D3', write_paths: [0] }], TABLES),
      't needs requirement_ids and write_paths',
    ],
    [
      catalogue(
        [{ id: 't', package: 'D4', requirement_ids: [0], write_paths: [7] }],
        TABLES,
      ),
      'write_paths index 7 is not in tables',
    ],
    [
      catalogue(
        [{ id: 't', package: 'D3', requirement_ids: ['0'], write_paths: [0] }],
        TABLES,
      ),
      'requirement_ids index 0 is not in tables',
    ],
    [
      catalogue(
        [{ id: 't', package: 'D3', requirement_ids: [-1], write_paths: [0] }],
        TABLES,
      ),
      'requirement_ids index -1 is not in tables',
    ],
  ])('%j is malformed input named tasks (%s)', (json, problem) => {
    expect(problemOf(json)).toBe(problem);
  });
});
