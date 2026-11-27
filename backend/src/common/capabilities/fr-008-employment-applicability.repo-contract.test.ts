import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  EMPLOYMENT_APPLICABILITY,
  EMPLOYMENT_REGISTER_ROWS,
  EMPLOYMENT_REQUIREMENT_IDS,
  GLOBAL_ACCEPTANCE_CRITERIA,
} from './employment-relationships-applicability';

const REGISTER_PATH = resolve(
  __dirname,
  '../../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

/** Run a guard call and return the HTTP status and code it refused with. */

describe('FR-008 BP-GLOBAL-AC-013 employment applicability gate', () => {
  it('copies every cell from the register row, never a default', () => {
    const lines = readFileSync(REGISTER_PATH, 'utf8').split(/\r?\n/);
    const header = lines[0].split(',');
    const reqCol = header.indexOf('requirement_id');
    for (const requirementId of EMPLOYMENT_REQUIREMENT_IDS) {
      const lineNo = EMPLOYMENT_REGISTER_ROWS[requirementId];
      const cells = lines[lineNo - 1].split(',');
      expect(cells[reqCol]).toBe(requirementId);
      for (const criterion of GLOBAL_ACCEPTANCE_CRITERIA) {
        const col = header.indexOf(criterion.replace(/-/g, '_'));
        expect(col).toBeGreaterThan(-1);
        const entry = EMPLOYMENT_APPLICABILITY.find(
          (e) => e.requirementId === requirementId && e.criterion === criterion,
        );
        const registerValue = cells[col] === 'N/A' ? 'NA' : cells[col];
        expect(entry?.value).toBe(registerValue);
      }
    }
  });
});
