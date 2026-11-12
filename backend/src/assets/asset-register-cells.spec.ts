import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * FR-016 (BP-BLUEPRINT-0749..0756-001, BP-GLOBAL-AC-013): every owned row carries
 * the register cells BP_GLOBAL_AC_001..012 = PENDING and 013 = APPLIES. A PENDING
 * cell blocks activation; it is never read as satisfied. This test pins the
 * register to that state so a row cannot be marked applied without the review.
 */
describe('FR-016 BP-BLUEPRINT-0749..0756-001: register cells are PENDING (001-012) and APPLIES (013)', () => {
  const REGISTER = join(
    __dirname,
    '../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
  );
  const lines = readFileSync(REGISTER, 'utf8').split('\n');
  const header = (lines[0] ?? '').split(',');
  const rowFor = (requirement: string) =>
    lines
      .slice(1)
      .map((line) => line.split(','))
      .find((cols) => cols[3] === requirement);

  const cell = (cols: string[], n: number) =>
    cols[header.indexOf(`BP_GLOBAL_AC_${String(n).padStart(3, '0')}`)];

  const OWNED: Array<[string, string]> = [
    ['BP-BLUEPRINT-0749-001', 'CONTROL_PREREQUISITE'],
    ['BP-BLUEPRINT-0750-001', 'CONTROL_PREREQUISITE'],
    ['BP-BLUEPRINT-0751-001', 'CONTROL_PREREQUISITE'],
    ['BP-BLUEPRINT-0752-001', 'ATOMIC_REQUIREMENT'],
    ['BP-BLUEPRINT-0753-001', 'ATOMIC_REQUIREMENT'],
    ['BP-BLUEPRINT-0754-001', 'CONTROL_PREREQUISITE'],
    ['BP-BLUEPRINT-0755-001', 'CONTROL_PREREQUISITE'],
    ['BP-BLUEPRINT-0756-001', 'CONTROL_PREREQUISITE'],
  ];

  it.each(OWNED)(
    'FR-016 %s: cells 001-012 PENDING and 013 APPLIES',
    (requirement, kind) => {
      const row = rowFor(requirement);
      expect(row).toBeDefined();
      expect(row?.[2]).toBe(kind);
      for (let n = 1; n <= 12; n++) {
        expect(cell(row ?? [], n)).toBe('PENDING');
      }
      expect(cell(row ?? [], 13)).toBe('APPLIES');
    },
  );
});
