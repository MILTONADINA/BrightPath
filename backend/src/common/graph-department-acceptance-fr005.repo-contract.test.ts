/**
 * BPA-DEPARTMENT-ACCEPTANCE FR-005 against the real graph task catalogue.
 *
 * Reads docs/product/PRODUCT_DEVELOPMENT_TASKS.json, so it is a host-only
 * repo-contract test (gate [84]), not collected by the canonical backend mount.
 * It proves the boundary the CI report binds named commits to is exactly the
 * declared D3/D4 write paths of the row's requirement, never the D2 helper.
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  DEPARTMENT_ACCEPTANCE_TASKS_PATH,
  parseImplementationBoundaries,
} from './graph-department-acceptance-boundary.helper';

const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const tasksText = readFileSync(
  resolve(REPO_ROOT, DEPARTMENT_ACCEPTANCE_TASKS_PATH),
  'utf8',
);

interface Catalogue {
  tasks: Array<{
    id: string;
    package: string;
    requirement_ids: number[];
    write_paths: number[];
  }>;
  tables: { paths: string[]; requirements: string[] };
}

describe('FR-005 real task catalogue boundary', () => {
  it('BP-BLUEPRINT-0171-001 resolves to the union of its D3 and D4 write paths only', () => {
    const catalogue = JSON.parse(tasksText) as Catalogue;
    const declared = (taskId: string): string[] => {
      const task = catalogue.tasks.find((t) => t.id === taskId);
      expect(task).toBeDefined();
      return task!.write_paths.map((i) => catalogue.tables.paths[i]);
    };
    const expected = [
      ...new Set([
        ...declared('PRODUCT-D3-BPA-DEPARTMENT-ACCEPTANCE'),
        ...declared('PRODUCT-D4-BPA-DEPARTMENT-ACCEPTANCE'),
      ]),
    ].sort();
    const boundary = parseImplementationBoundaries(tasksText).get(
      'BP-BLUEPRINT-0171-001',
    );

    expect(boundary).toEqual(expected);
    expect(boundary).toContain(
      'backend/src/departments/departments.service.ts',
    );
    expect(boundary).not.toContain(
      'backend/src/common/graph-department-acceptance-policy-helper.ts',
    );
  });
});
