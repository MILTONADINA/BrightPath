import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  TERTIARY_STANDALONE_IDS,
  validateReconciliationCoverage,
} from './tertiary-policy.helper';

describe('FR-001 / US-84.1 BP-BLUEPRINT-0544-001: policy-bound lifecycle contracts', () => {
  it('US-84.1: removing a standalone admission, enrolment or progression id fails coverage validation', () => {
    const register = readFileSync(
      join(
        __dirname,
        '..',
        '..',
        '..',
        'docs',
        'product',
        'PRODUCT_REQUIREMENT_REGISTER.csv',
      ),
      'utf8',
    );
    const ids = Object.values(TERTIARY_STANDALONE_IDS);
    // The real register keeps all three outcomes traceable.
    expect(
      validateReconciliationCoverage(ids.filter((id) => register.includes(id))),
    ).toEqual({
      ok: true,
      missing: [],
    });
    for (const removed of ids) {
      const verdict = validateReconciliationCoverage(
        ids.filter((id) => id !== removed),
      );
      expect(verdict).toEqual({ ok: false, missing: [removed] });
    }
  });
});
