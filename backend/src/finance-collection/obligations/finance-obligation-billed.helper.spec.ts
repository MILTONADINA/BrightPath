import { splitAlreadyBilled } from './finance-obligation-billed.helper';
import type { FrozenFeeLine } from './finance-obligation-capture.helper';
import { judgeStructures } from './finance-obligation-structure-lineage.helper';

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

const judge = (
  lines: { structureId: string; perTerm: boolean }[],
  heldId: string,
  heldTerm: string | null,
  termId: string | null,
) =>
  judgeStructures(
    {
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
    { tenantId: 't', organizationId: 'o' },
    lines,
    [{ structureId: heldId, termId: heldTerm }],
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
    expect((await rows('term-1')).billed.size).toBe(0);
    expect((await rows('term-2')).billed.size).toBe(1);
    expect((await rows(null)).billed.size).toBe(1);
  });

  it('a held structure the version still holds is not one it replaces', async () => {
    const both = ['fs', 'other'].map((structureId) => ({
      structureId,
      perTerm: false,
    }));
    const verdict = await judge(both, 'fs', null, null);
    expect([[...verdict.billed], [...verdict.unrecorded]]).toEqual([
      ['fs'],
      [],
    ]);
    const dropped = await judge([both[1]], 'fs', null, null);
    expect([...dropped.unrecorded]).toEqual(['other']);
  });
});
