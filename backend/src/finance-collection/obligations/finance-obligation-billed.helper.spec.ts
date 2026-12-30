import { splitAlreadyBilled } from './finance-obligation-billed.helper';
import type { FrozenFeeLine } from './finance-obligation-capture.helper';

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
        findMany: jest
          .fn()
          .mockResolvedValue([
            { fee_structure_id: 'fs', source_fee_item_id: null },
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

  it('only a TERM line in a batch with a term skips the yearly check', async () => {
    const { due } = await split(line('TERM'), 'term-2');
    expect(due).toHaveLength(1);
  });
});
