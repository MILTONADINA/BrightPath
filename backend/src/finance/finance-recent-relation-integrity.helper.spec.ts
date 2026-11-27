import { DomainException } from '../common/errors/domain.exception';
import {
  assertRecentInvoiceRelationIntegrity,
  assertRecentPaymentRelationIntegrity,
} from './finance-recent-relation-integrity.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';

describe('exact recent finance relation cohorts', () => {
  it.each([
    ['invoice', assertRecentInvoiceRelationIntegrity],
    ['payment', assertRecentPaymentRelationIntegrity],
  ] as const)(
    'checks only the requested top-N %s base rows before relation filtering',
    async (_kind, assertRecent) => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ poisoned: false }]),
      };

      await assertRecent(tx as never, TENANT, 17, {
        tenantWide: false,
        organizationIds: [SCHOOL],
      });

      const query = tx.$queryRaw.mock.calls[0][0];
      const sql = query.strings.join(' ').replace(/\s+/g, ' ');
      expect(sql).toContain('ORDER BY recent_base.created_at DESC');
      expect(sql).toContain('recent_base.id DESC LIMIT');
      expect(sql).toContain('scope_student.id = recent_base.student_id');
      expect(query.values).toEqual(
        expect.arrayContaining([TENANT, SCHOOL, 17]),
      );
    },
  );

  it('fails closed when a relation predicate would erase a requested row', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ poisoned: true }]),
    };

    await expect(
      assertRecentPaymentRelationIntegrity(tx as never, TENANT, 5),
    ).rejects.toBeInstanceOf(DomainException);
  });
});
