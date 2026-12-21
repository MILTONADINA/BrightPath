import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ACADEMIC_GLOBAL_ACCEPTANCE_CRITERIA,
  ACADEMIC_REGISTER_ROWS,
  ACADEMIC_STRUCTURE_APPLICABILITY,
} from './academic-structure-applicability';

const REGISTER_PATH = resolve(
  __dirname,
  '../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

/**
 * FR-008 (BP-GLOBAL-AC-013): the feature-02 academic register is a
 * transcription of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, never a
 * default. Each owned row is pinned to its CSV line and all 13 cells, so a hand
 * edit that marks a PENDING cell APPLIES fails here.
 */
describe('FR-008 academic-structure register vs PRODUCT_REQUIREMENT_REGISTER.csv', () => {
  it('copies every cell of BP-ASSESSMENT-DEFINE-001 and BP-ASSESSMENT-POLICY-001 from their CSV lines', () => {
    const lines = readFileSync(REGISTER_PATH, 'utf8').split(/\r?\n/);
    const header = lines[0].split(',');
    const requirementColumn = header.indexOf('requirement_id');
    expect(requirementColumn).toBeGreaterThan(-1);
    expect(Object.keys(ACADEMIC_REGISTER_ROWS).sort()).toEqual(
      Object.keys(ACADEMIC_STRUCTURE_APPLICABILITY).sort(),
    );
    for (const [id, lineNumber] of Object.entries(ACADEMIC_REGISTER_ROWS)) {
      const columns = lines[lineNumber - 1].split(',');
      expect(columns[requirementColumn]).toBe(id);
      for (const criterion of ACADEMIC_GLOBAL_ACCEPTANCE_CRITERIA) {
        const column = header.indexOf(criterion);
        expect(column).toBeGreaterThan(-1);
        expect({ id, criterion, cell: columns[column] }).toEqual({
          id,
          criterion,
          cell: ACADEMIC_STRUCTURE_APPLICABILITY[id][criterion],
        });
      }
    }
  });
});
