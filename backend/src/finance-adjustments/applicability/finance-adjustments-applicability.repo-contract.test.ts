import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  FINANCE_ADJUSTMENTS_APPLICABILITY,
  FINANCE_ADJUSTMENTS_REGISTER_ROWS,
  GLOBAL_ACCEPTANCE_CRITERIA,
} from './finance-adjustments-applicability.register';

const REGISTER_PATH = resolve(
  __dirname,
  '../../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

/**
 * FR-008 (BP-GLOBAL-AC-013): the feature-18 register is a transcription of
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, never a default. This test
 * pins each owned row to its CSV line (52/54/55) and every one of the 13 cells,
 * so a hand edit that disagrees with the owner-controlled register fails.
 * A PENDING cell in the CSV must be PENDING here too.
 */
describe('FR-008 finance-adjustments register vs PRODUCT_REQUIREMENT_REGISTER.csv', () => {
  it('copies record kind, profile and every cell from CSV lines 52/54/55', () => {
    const lines = readFileSync(REGISTER_PATH, 'utf8').split(/\r?\n/);
    const header = lines[0].split(',');
    const requirementColumn = header.indexOf('requirement_id');
    const kindColumn = header.indexOf('record_kind');
    const profileColumn = header.indexOf('profile_id');
    expect(requirementColumn).toBeGreaterThan(-1);

    for (const id of Object.keys(FINANCE_ADJUSTMENTS_REGISTER_ROWS)) {
      const lineNumber = FINANCE_ADJUSTMENTS_REGISTER_ROWS[id];
      const columns = lines[lineNumber - 1].split(',');
      const entry = FINANCE_ADJUSTMENTS_APPLICABILITY[id];
      expect(columns[requirementColumn]).toBe(id);
      expect(entry.registerRow).toBe(lineNumber);
      expect(columns[kindColumn]).toBe(entry.recordKind);
      expect(columns[profileColumn]).toBe(entry.profile);
      for (const criterion of GLOBAL_ACCEPTANCE_CRITERIA) {
        const column = header.indexOf(criterion.replace(/-/g, '_'));
        expect(column).toBeGreaterThan(-1);
        expect(entry.cells[criterion]).toBe(columns[column]);
      }
    }
  });

  it('names exactly the three rows the register lines carry', () => {
    const lines = readFileSync(REGISTER_PATH, 'utf8').split(/\r?\n/);
    const header = lines[0].split(',');
    const requirementColumn = header.indexOf('requirement_id');
    const named = Object.entries(FINANCE_ADJUSTMENTS_REGISTER_ROWS).map(
      ([id, lineNumber]) => [
        id,
        lines[lineNumber - 1].split(',')[requirementColumn],
      ],
    );
    expect(named).toEqual([
      ['BP-FIN-CORRECTION-001', 'BP-FIN-CORRECTION-001'],
      ['BP-FIN-MANUAL-SETTLEMENT-001', 'BP-FIN-MANUAL-SETTLEMENT-001'],
      ['BP-FIN-VIEW-001', 'BP-FIN-VIEW-001'],
    ]);
  });
});
