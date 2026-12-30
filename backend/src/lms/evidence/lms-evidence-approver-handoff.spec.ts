import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  world,
  TENANT,
  SCHOOL,
  PERSON,
  ADMIN,
} from '../../approver-grants/approver-grants.spec-helper';
import { LmsLifecycleEvidenceAuthority } from '../lms-lifecycle-approvers';
import { LmsEvidenceWriter } from './lms-evidence-write.helper';

it('evidence handoff mutation sentinel: revalidates approval on the effect connection before the audit lock', async () => {
  const w = world();
  w.nominated({ operations: [approverOperation('lms.discussion_policy')] });
  const named = new NamedApproverService(w.prisma, {
    user: { tenant_id: TENANT },
  });
  const authority = new LmsLifecycleEvidenceAuthority(named, {
    user: { tenant_id: TENANT },
  });
  // This unit test supplies admission explicitly; production remains refused.
  jest.spyOn(authority, 'isOperationAdmitted').mockResolvedValue(true);
  const order: string[] = [];
  w.db.$executeRaw.mockImplementation(() => {
    order.push('lock');
    return Promise.resolve(1);
  });
  const original = authority.isNamedApprover.bind(authority);
  jest
    .spyOn(authority, 'isNamedApprover')
    .mockImplementation(async (...args) => {
      const result = await original(...args);
      order.push('approved');
      return result;
    });
  const writer = new LmsEvidenceWriter(w.prisma, authority);
  const effect = jest.fn(() =>
    Promise.reject(new Error('retained proposal absent')),
  );
  await expect(
    writer.write(
      'discussion',
      {
        tenantId: TENANT,
        personId: PERSON,
        organizationIds: [SCHOOL],
      },
      {
        organizationId: SCHOOL,
        intentId: '00000000-0000-4000-8000-000000000001',
        baseVersion: 0,
        preparedBy: ADMIN,
        reason: 'Independent institution review',
        evidenceRef: 'review-1',
      },
      effect,
    ),
  ).rejects.toThrow('retained proposal absent');
  // The named-approver read takes the school lock itself, after the writer's
  // own: approval is still judged under the lock, before the audit lock.
  expect(order).toEqual(['lock', 'lock', 'approved', 'lock']);
  expect(effect).toHaveBeenCalledWith(w.tx);
  expect(w.db.audit_logs.rows).toHaveLength(0);
});
