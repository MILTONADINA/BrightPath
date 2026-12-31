/** Feature 77 FR-032: the thesis routes are catalogued and on no release list. */
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

const ROWS = [
  [
    'university.research_thesis.submit',
    'BP-THESIS-SUBMIT-001',
    'POST /api/v1/university/research/:id/submissions',
    'ZERO_OR_ONE',
  ],
  [
    'university.research_thesis.own_project_list',
    'BP-THESIS-OWN-PROJECT-LIST-001',
    'GET /api/v1/university/research/own/projects',
    'NONE',
  ],
  [
    'university.research_thesis.dvc_list',
    'BP-THESIS-DVC-LIST-001',
    'GET /api/v1/university/dvc/thesis',
    'NONE',
  ],
  [
    'university.research_thesis.dvc_stats',
    'BP-THESIS-DVC-STATS-001',
    'GET /api/v1/university/dvc/stats',
    'NONE',
  ],
  [
    'university.research_thesis.dvc_pending_list',
    'BP-THESIS-DVC-PENDING-LIST-001',
    'GET /api/v1/university/dvc/pending/thesis',
    'NONE',
  ],
] as const;

describe('thesis catalogue rows (FR-032)', () => {
  it.each(ROWS)(
    '%s cites its own pending id',
    (id, requirement, binding, effect) => {
      const rows = RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => entry.binding === binding,
      );
      expect(
        rows.map((entry) => [
          entry.catalogue_operation_id,
          entry.requirement_id,
          entry.effect_class,
        ]),
      ).toEqual([[id, requirement, effect]]);
      expect(LIST_A_OPERATION_IDS).not.toContain(requirement);
    },
  );
});
