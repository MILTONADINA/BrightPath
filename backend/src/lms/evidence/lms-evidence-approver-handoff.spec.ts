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
  w.db.$executeRaw.mockImplementation((...args: unknown[]) => {
    // A tagged-template call passes its values after the strings array;
    // a Prisma.sql call carries them on the object.
    const key = Array.isArray(args[0])
      ? args[1]
      : (args[0] as { values: unknown[] }).values[0];
    order.push(`lock ${String(key)}`);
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
  // Feature-30 FR-037: the school lock, then the person, then the audit lock.
  expect(order).toEqual([
    `lock access-role-grants:${TENANT}:${SCHOOL}`,
    `lock access-duty:${TENANT}:${PERSON}`,
    'approved',
    `lock audit_facts:${TENANT}`,
  ]);
  expect(effect).toHaveBeenCalledWith(w.tx);
  expect(w.db.audit_logs.rows).toHaveLength(0);
});
