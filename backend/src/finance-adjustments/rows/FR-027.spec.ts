import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  FINANCE_ACCEPTANCE_MATRIX,
  matrixComplete,
} from '../finance-acceptance-matrix';

describe('FR-027 named acceptance matrix with RED/GREEN mutation evidence', () => {
  it('names every boundary the verification criterion lists', () => {
    const text = FINANCE_ACCEPTANCE_MATRIX.map((b) => b.boundary).join(' | ');
    for (const word of [
      'duplicate',
      'scope',
      'callback',
      'race',
      'paging',
      'revocation',
      'rounding',
      'currencies',
      'stale',
      'reused',
      'unallocated',
      'timeout',
      'dispute',
      'document-version',
      'offline',
    ]) {
      expect(text).toContain(word);
    }
  });

  it('every in-feature boundary points at an existing row spec', () => {
    expect(
      Array.from(
        FINANCE_ACCEPTANCE_MATRIX.filter((x) => x.spec.endsWith('.spec.ts')),
      ).length,
    ).toBeGreaterThan(0);
    for (const b of FINANCE_ACCEPTANCE_MATRIX.filter((x) =>
      x.spec.endsWith('.spec.ts'),
    )) {
      expect(existsSync(path.join(__dirname, b.spec))).toBe(true);
    }
  });

  it('is not complete until every boundary carries a real mutation receipt', () => {
    expect(matrixComplete()).toBe(false);
    const recorded = FINANCE_ACCEPTANCE_MATRIX.map((b) => ({
      ...b,
      mutation: 'RECORDED' as const,
      receipt: 'r',
    }));
    expect(matrixComplete(recorded)).toBe(true);
  });

  it('BP-FINANCE-VERIFICATION-001 FR-027 NOT_PROVEN (fixer reported unproven): a missing result for any single named boundary prevents completion, and every in-feature boundary spec really contains tests', () => {
    const recorded = FINANCE_ACCEPTANCE_MATRIX.map((b) => ({
      ...b,
      mutation: 'RECORDED' as const,
      receipt: 'r',
    }));
    expect(matrixComplete(recorded)).toBe(true);
    recorded.forEach((_, i) => {
      const noReceipt = recorded.map((b, j) =>
        j === i ? { ...b, receipt: null } : b,
      );
      const pending = recorded.map((b, j) =>
        j === i ? { ...b, mutation: 'PENDING' as const } : b,
      );
      expect(matrixComplete(noReceipt)).toBe(false);
      expect(matrixComplete(pending)).toBe(false);
    });
    expect(matrixComplete([])).toBe(true);
    expect(new Set(FINANCE_ACCEPTANCE_MATRIX.map((b) => b.id)).size).toBe(
      FINANCE_ACCEPTANCE_MATRIX.length,
    );
    for (const b of FINANCE_ACCEPTANCE_MATRIX.filter(
      (x) => x.spec.endsWith('.spec.ts') && !x.spec.includes('/'),
    )) {
      expect(readFileSync(path.join(__dirname, b.spec), 'utf8')).toMatch(
        /\bit\(/,
      );
    }
  });
});
