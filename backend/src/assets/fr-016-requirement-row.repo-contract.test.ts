import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import {
  GLOBAL_AC_CELLS,
  evaluateActivationApplicability,
} from '../common/graph-institution-model-policy-helper';
import {
  ASSET_MODEL_SIGNALS,
  recordAssetModelSignal,
} from './asset-model-signals.helper';
import {
  type PurchaseValueClient,
  purchaseValueByCurrency,
} from './asset-money-totals.helper';

/**
 * Feature 59 FR-016 (features/feature-59-asset-stock-model.md): the eight owned
 * rows carry register cells `BP_GLOBAL_AC_001..012` = `PENDING` and
 * `BP_GLOBAL_AC_013` = `APPLIES`; a `PENDING` cell blocks activation of its row
 * in every profile and is never read as satisfied; the implementation must
 * still meet AC-001..AC-012 (notably AC-006 exact decimal money and AC-011
 * redacted signals with owner, threshold and runbook).
 *
 * The register row is a governed repository file, so this proof lives in a
 * *.repo-contract.test.ts run on the host by gate [84] (INV-VERIFY-097); the
 * activation decision itself is the real backend gate
 * (evaluateActivationApplicability), which takes only the cells, so no profile
 * can opt out of a PENDING block.
 */

const REPO_ROOT = join(__dirname, '../../..');
const REGISTER = join(
  REPO_ROOT,
  'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

const OWNED: ReadonlyArray<[id: string, recordKind: string]> = [
  ['BP-BLUEPRINT-0749-001', 'CONTROL_PREREQUISITE'],
  ['BP-BLUEPRINT-0750-001', 'CONTROL_PREREQUISITE'],
  ['BP-BLUEPRINT-0751-001', 'CONTROL_PREREQUISITE'],
  ['BP-BLUEPRINT-0752-001', 'ATOMIC_REQUIREMENT'],
  ['BP-BLUEPRINT-0753-001', 'ATOMIC_REQUIREMENT'],
  ['BP-BLUEPRINT-0754-001', 'CONTROL_PREREQUISITE'],
  ['BP-BLUEPRINT-0755-001', 'CONTROL_PREREQUISITE'],
  ['BP-BLUEPRINT-0756-001', 'CONTROL_PREREQUISITE'],
];

const CELLS = Array.from(
  { length: 13 },
  (_, index) => `BP_GLOBAL_AC_${String(index + 1).padStart(3, '0')}`,
);

interface Register {
  header: string[];
  rows: Map<string, string[]>;
}

function register(): Register {
  const lines = readFileSync(REGISTER, 'utf8').split(/\r?\n/);
  const header = (lines[0] ?? '').split(',');
  const rows = new Map<string, string[]>();
  for (const line of lines.slice(1)) {
    const columns = line.split(',');
    if (columns.length > 3) rows.set(columns[3], columns);
  }
  return { header, rows };
}

function cellsOf(reg: Register, requirement: string): Record<string, string> {
  const row = reg.rows.get(requirement);
  if (!row) throw new Error(`${requirement} is absent from the register`);
  return Object.fromEntries(
    CELLS.map((cell) => [cell, row[reg.header.indexOf(cell)]]),
  );
}

describe('feature 59 FR-016 register applicability for the asset stock model', () => {
  it('BP-BLUEPRINT-0749-001 BP-BLUEPRINT-0750-001 BP-BLUEPRINT-0751-001 BP-BLUEPRINT-0752-001 BP-BLUEPRINT-0753-001 BP-BLUEPRINT-0754-001 BP-BLUEPRINT-0755-001 BP-BLUEPRINT-0756-001 BP-GLOBAL-AC-013 FR-016: each owned register row carries exactly one state per global criterion (001-012 PENDING, 013 APPLIES) and the real activation gate refuses it on every PENDING cell', () => {
    const reg = register();
    // A vacuous read must never pass: the register carries the 13 criteria once.
    expect(CELLS.filter((cell) => reg.header.includes(cell))).toEqual(CELLS);
    expect(reg.header.length).toBe(new Set(reg.header).size);

    for (const [requirement, recordKind] of OWNED) {
      const row = reg.rows.get(requirement);
      expect({ requirement, present: row !== undefined }).toEqual({
        requirement,
        present: true,
      });
      expect({ requirement, recordKind: row?.[2] }).toEqual({
        requirement,
        recordKind,
      });
      // One explicit state per criterion, from the closed vocabulary only. A
      // bare N/A or an empty cell is not a decision and would let a row drift.
      const cells = cellsOf(reg, requirement);
      expect(
        Object.entries(cells)
          .filter(([, value]) => !/^(PENDING|APPLIES|N\/A:\S+)$/.test(value))
          .map(([cell]) => cell),
      ).toEqual([]);
      for (let n = 1; n <= 12; n += 1) {
        expect({ requirement, cell: n, state: cells[CELLS[n - 1]] }).toEqual({
          requirement,
          cell: n,
          state: 'PENDING',
        });
      }
      expect(cells.BP_GLOBAL_AC_013).toBe('APPLIES');

      // The real gate: every PENDING cell blocks, whatever the profile.
      const verdict = evaluateActivationApplicability(cells);
      expect({ requirement, activatable: verdict.activatable }).toEqual({
        requirement,
        activatable: false,
      });
      expect(verdict.blockers.map((blocker) => blocker.cell)).toEqual([
        ...GLOBAL_AC_CELLS,
      ]);
      expect(
        verdict.blockers.every((blocker) => blocker.reason === 'PENDING'),
      ).toBe(true);
    }

    // Non-vacuity: the gate can pass, but only when every cell carries a
    // decision. APPLIES alone is an evidence obligation and keeps blocking.
    const sample = cellsOf(reg, 'BP-BLUEPRINT-0754-001');
    const receipted = Object.fromEntries(
      GLOBAL_AC_CELLS.map((cell) => [cell, 'N/A:LB-06-receipt']),
    );
    expect(evaluateActivationApplicability(receipted)).toEqual({
      activatable: true,
      blockers: [],
    });
    expect(
      evaluateActivationApplicability(
        Object.fromEntries(GLOBAL_AC_CELLS.map((cell) => [cell, 'APPLIES'])),
      ).blockers.every(
        (blocker) => blocker.reason === 'APPLIES_WITHOUT_EVIDENCE',
      ),
    ).toBe(true);
    expect(
      evaluateActivationApplicability({
        ...receipted,
        BP_GLOBAL_AC_004: 'N/A',
      }).blockers,
    ).toEqual([
      { cell: 'BP_GLOBAL_AC_004', reason: 'NA_WITHOUT_DECISION_RECEIPT' },
    ]);
    expect(sample.BP_GLOBAL_AC_004).toBe('PENDING');
  });

  it('BP-BLUEPRINT-0751-001 BP-BLUEPRINT-0754-001 BP-BLUEPRINT-0755-001 FR-016 AC-006 AC-011: the implementation meets exact decimal money per ISO currency (an unknown is null, never zero) and emits redacted asset signals carrying owner, threshold and runbook', async () => {
    const where = { tenant_id: 'tenant-1', organization_id: 'school-1' };
    const grouped = jest.fn().mockResolvedValue([
      {
        purchase_currency: 'KES',
        _sum: { purchase_price: new Prisma.Decimal('1050.50') },
        _count: { _all: 2 },
      },
      {
        purchase_currency: 'NGN',
        _sum: { purchase_price: new Prisma.Decimal('7.25') },
        _count: { _all: 1 },
      },
      {
        purchase_currency: null,
        _sum: { purchase_price: new Prisma.Decimal('99.99') },
        _count: { _all: 1 },
      },
    ]);
    const totals = await purchaseValueByCurrency(
      { assets: { groupBy: grouped } } as unknown as PurchaseValueClient,
      where,
    );
    // Grouped by currency: no total adds amounts in different currencies.
    expect(totals).toEqual([
      { currency: 'KES', total: '1050.50', assetCount: 2 },
      { currency: 'NGN', total: '7.25', assetCount: 1 },
      { currency: null, total: null, assetCount: 1 },
    ]);
    expect(grouped).toHaveBeenCalledWith({
      by: ['purchase_currency'],
      where: { ...where, purchase_price: { not: null } },
      _sum: { purchase_price: true },
      _count: { _all: true },
    });

    // AC-011: every signal carries a named owner, threshold and runbook, and
    // the emitted line keeps only a hash of the asset reference (AC-007).
    for (const [name, definition] of Object.entries(ASSET_MODEL_SIGNALS)) {
      expect({ name, owner: definition.owner.length > 0 }).toEqual({
        name,
        owner: true,
      });
      expect(definition.threshold.length).toBeGreaterThan(0);
      expect(definition.runbook_ref).toContain(
        'feature-59-asset-stock-model.md',
      );
    }
    const line = recordAssetModelSignal(
      'asset_custody_conflict_total',
      'asset.custody.handover',
      'asset-1234',
    );
    expect(line.asset_hash).toHaveLength(16);
    expect(JSON.stringify(line)).not.toContain('asset-1234');
    expect(line).toMatchObject({
      message: 'ASSET_MODEL_SIGNAL',
      signal: 'asset_custody_conflict_total',
      outcome: 'ASSET.CUSTODY.STALE',
    });
  });
});
