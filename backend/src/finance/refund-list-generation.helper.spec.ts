import type { Prisma } from '@prisma/client';
import { refundListGeneration } from './refund-list-generation.helper';

describe('refundListGeneration emitted snapshot', () => {
  it('fingerprints every mutable payment and student value emitted by the page', async () => {
    let query: Prisma.Sql | undefined;
    const tx = {
      $queryRaw: jest.fn(async (statement: Prisma.Sql) => {
        query = statement;
        return [{ generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' }];
      }),
    };

    await expect(
      refundListGeneration(tx as never, '00000000-0000-4000-8000-000000000001'),
    ).resolves.toBe('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');

    const sql = query?.strings.join(' ') ?? '';
    expect(sql).toContain('p.receipt_number');
    expect(sql).toContain('p.amount::text');
    expect(sql).toContain('p.payment_method');
    expect(sql).toContain('p.payment_date::text');
    expect(sql).toContain('p.status');
    expect(sql).toContain('s.first_name');
    expect(sql).toContain('s.last_name');
    expect(sql).toContain('s.admission_number');
    expect(sql).toContain('p.student_id = r.student_id');
  });
});
