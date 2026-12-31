import { splitAlreadyBilled } from './finance-obligation-billed.helper';
import type { FrozenFeeLine } from './finance-obligation-capture.helper';
import { judgeFees } from './finance-obligation-fee-lineage.helper';

/** features/feature-19 FR-019.a: a resumed batch never bills a yearly fee twice. */
const line = (period?: string): FrozenFeeLine => ({
  fee_structure_id: 'fs',
  fee_item_id: null,
  grade_level_id: null,
  term_id: null,
  name: 'Levy',
  amount: '10.00',
  ...(period ? { period: period as FrozenFeeLine['period'] } : {}),
});

const split = (fee: FrozenFeeLine, termId: string | null) =>
  splitAlreadyBilled(
    {
      invoice_items: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'i',
            fee_structure_id: 'fs',
            source_fee_item_id: null,
            invoices: { term_id: termId },
          },
        ]),
      },
      finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
      finance_fee_additions: { findMany: jest.fn().mockResolvedValue([]) },
      fee_structures: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'fs',
            lineage_id: null,
            category: 'levy',
            grade_level_id: null,
          },
        ]),
      },
    } as never,
    {
      tenantId: 't',
      organizationId: 'o',
      studentId: 's',
      policyId: 'p',
      academicYearId: 'y',
      termId,
    },
    [fee],
  );

const use = (structureId: string) => ({ structureId, itemId: null });

const judge = (
  lines: { structureId: string; perTerm: boolean }[],
  heldId: string,
  heldTerm: string | null,
  termId: string | null,
) =>
  judgeFees(
    {
      finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
      finance_fee_additions: { findMany: jest.fn().mockResolvedValue([]) },
      fee_structures: {
        findMany: jest.fn().mockResolvedValue(
          ['fs', 'other'].map((id) => ({
            id,
            lineage_id: null,
            category: 'levy',
            grade_level_id: null,
          })),
        ),
      },
    } as never,
    { tenantId: 't', organizationId: 'o', academicYearId: 'y' },
    lines.map((row) => ({ ...use(row.structureId), perTerm: row.perTerm })),
    [{ ...use(heldId), termId: heldTerm, perTerm: true }],
    termId,
  );

describe('splitAlreadyBilled', () => {
  it.each([
    ['YEAR', 'term-2'],
    ['UNSUPPORTED', 'term-2'],
    ['weekly', 'term-2'],
    [undefined, 'term-2'],
    ['TERM', null],
  ])('a %s line already billed is not due again', async (period, termId) => {
    const { due, billed } = await split(line(period), termId);
    expect([due.length, billed.length]).toEqual([0, 1]);
  });

  it('a TERM line in a batch with a term counts only that term and invoices without one', async () => {
    const rows = (term: string | null) =>
      judge([{ structureId: 'fs', perTerm: true }], 'fs', term, 'term-2');
    expect(await rows('term-1')).toEqual(['due']);
    expect(await rows('term-2')).toEqual(['billed']);
    expect(await rows(null)).toEqual(['billed']);
  });

  it('a held structure the version still holds is not one it replaces', async () => {
    const both = ['fs', 'other'].map((structureId) => ({
      structureId,
      perTerm: false,
    }));
    expect(await judge(both, 'fs', null, null)).toEqual(['billed', 'due']);
    expect(await judge([both[1]], 'fs', null, null)).toEqual(['unrecorded']);
  });

  it('two lines of one lineage are never both due, even with nothing billed', async () => {
    const tx = {
      finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
      finance_fee_additions: { findMany: jest.fn().mockResolvedValue([]) },
      fee_structures: {
        findMany: jest.fn().mockResolvedValue(
          ['fs', 'other'].map((id) => ({
            id,
            lineage_id: id === 'other' ? 'fs' : null,
            category: 'levy',
            grade_level_id: null,
          })),
        ),
      },
    } as never;
    const lines = ['fs', 'other'].map((id) => ({ ...use(id), perTerm: false }));
    expect(
      await judgeFees(
        tx,
        { tenantId: 't', organizationId: 'o', academicYearId: 'y' },
        lines,
        [],
        null,
      ),
    ).toEqual(['due', 'unrecorded']);
  });
});

describe('FR-019.j an approval counts only for its two recorded fees', () => {
  // C was linked to A and D to B after a second person approved A beside B.
  const fees = [
    ['a', null],
    ['b', null],
    ['c', 'a'],
    ['d', 'b'],
  ].map(([id, lineage_id]) => ({
    id,
    lineage_id,
    category: 'levy',
    grade_level_id: null,
  }));
  const tx = {
    finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
    finance_fee_additions: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ new_fee_key: 'a', old_fee_key: 'b' }]),
    },
    fee_structures: { findMany: jest.fn().mockResolvedValue(fees) },
  } as never;

  it.each([
    ['a', 'b', 'due'],
    ['c', 'b', 'unrecorded'],
    ['a', 'd', 'unrecorded'],
  ])('%s beside billed %s is %s', async (line, billed, verdict) => {
    expect(
      await judgeFees(
        tx,
        { tenantId: 't', organizationId: 'o', academicYearId: 'y' },
        [{ ...use(line), perTerm: false }],
        [{ ...use(billed), perTerm: false, termId: null }],
        null,
      ),
    ).toEqual([verdict]);
  });
});
