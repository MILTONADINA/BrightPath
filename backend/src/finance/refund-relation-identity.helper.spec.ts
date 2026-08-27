import { DomainException } from '../common/errors/domain.exception';
import {
  assertRefundCohortRelationIntegrity,
  assertRefundRelationIdentity,
  stripRefundPaymentRelationIdentity,
} from './refund-relation-identity.helper';

describe('refund student/payment relation identity', () => {
  it('rejects a same-tenant refund cross-wired to another student payment', () => {
    expect(() =>
      assertRefundRelationIdentity({
        student_id: 'student-a',
        payments: { student_id: 'student-b' },
      }),
    ).toThrow(DomainException);
  });

  it('accepts only the identical refund and payment student', () => {
    expect(() =>
      assertRefundRelationIdentity({
        student_id: 'student-a',
        payments: { student_id: 'student-a' },
      }),
    ).not.toThrow();
  });

  it('strips the private payment student identity after validation', () => {
    expect(
      stripRefundPaymentRelationIdentity({
        id: 'refund-a',
        student_id: 'student-a',
        payments: {
          id: 'payment-a',
          student_id: 'student-a',
        },
      }),
    ).toEqual({
      id: 'refund-a',
      student_id: 'student-a',
      payments: { id: 'payment-a' },
    });
  });

  it('detects poisoned rows before pagination and binds the raw cohort', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ poisoned: true }]),
    };
    await expect(
      assertRefundCohortRelationIntegrity(
        tx as never,
        '00000000-0000-4000-8000-000000000001',
        'pending',
      ),
    ).rejects.toThrow(DomainException);

    const query = tx.$queryRaw.mock.calls[0][0];
    const sql = query.strings.join(' ').replace(/\s+/g, ' ');
    expect(sql).toContain('AND NOT EXISTS ( SELECT 1 FROM payments p');
    expect(sql).toContain('p.id = r.payment_id');
    expect(sql).toContain('p.student_id = r.student_id');
    expect(sql).toContain('tenant_payment_student.tenant_id =');
    expect(sql).toContain('tenant_payment_guardian.tenant_id =');
    expect(query.values).toEqual(
      expect.arrayContaining([
        '00000000-0000-4000-8000-000000000001',
        'pending',
      ]),
    );
  });

  it('binds single-refund and actor-organization filters to the poison cohort', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ poisoned: false }]),
    };
    const refundId = '00000000-0000-4000-8000-000000000099';
    const organizationId = '00000000-0000-4000-8000-000000000201';

    await assertRefundCohortRelationIntegrity(
      tx as never,
      '00000000-0000-4000-8000-000000000001',
      undefined,
      { tenantWide: false, organizationIds: [organizationId] },
      refundId,
    );

    const query = tx.$queryRaw.mock.calls[0][0];
    const sql = query.strings.join(' ').replace(/\s+/g, ' ');
    expect(sql).toContain('AND r.id =');
    expect(sql).toContain('scope_student.id = r.student_id');
    expect(query.values).toEqual(
      expect.arrayContaining([refundId, organizationId]),
    );
  });
});
