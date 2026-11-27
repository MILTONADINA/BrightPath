import type { PrismaService } from '../prisma/prisma.service';
import {
  ACTOR,
  mockPrisma,
  OTHER_ACTOR,
  SCHOOL,
  TENANT,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyRightsAuthorityService } from './locale-policy-rights-authority.service';
import { LocalePolicyRightsIntakeService } from './locale-policy-rights-intake.service';

/**
 * US-24.3 acceptance: BP-RIGHTS-INTAKE-AC-001, BP-BLUEPRINT-0349-R03-AC-001,
 * BP-BLUEPRINT-0434-R01-AC-001. The same request twice, once as an impostor and
 * once as an unrelated guardian: identical neutral responses, one case
 * identity, no existence signal; an old consent box grants no authority.
 */
describe('US-24.3 identity-opaque rights case', () => {
  it('[BP-RIGHTS-INTAKE-001 US-24.3] impostor and unrelated guardian get identical receipts and reconcile into one case', async () => {
    const db = mockPrisma();
    db.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
    db.students.findFirst.mockResolvedValue({ id: 'student-1' });
    db.privacy_rights_cases.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ id: 'case-1', any_verified: false });
    db.privacy_rights_cases.create.mockResolvedValue({ id: 'case-1' });
    const service = new LocalePolicyRightsIntakeService(
      db as unknown as PrismaService,
      new LocalePolicyRightsAuthorityService(),
    );
    const base = {
      organization_id: SCHOOL,
      right_kind: 'erasure' as const,
      subject_identifier: 'ADM-001',
      channel: 'portal' as const,
    };
    const impostor = await service.open(
      { tenantId: TENANT, actorId: ACTOR },
      { ...base, intent_id: 'intent-impostor-1', requester_kind: 'subject' },
    );
    const guardian = await service.open(
      { tenantId: TENANT, actorId: OTHER_ACTOR },
      { ...base, intent_id: 'intent-guardian-1', requester_kind: 'guardian' },
    );
    expect(JSON.stringify(impostor)).toBe(JSON.stringify(guardian));
    expect(db.privacy_rights_cases.create).toHaveBeenCalledTimes(1);
    expect(db.privacy_rights_case_requests.create).toHaveBeenCalledTimes(2);
    for (const call of db.privacy_rights_case_requests.create.mock.calls) {
      expect(call[0].data.authority_state).not.toBe('verified');
    }
  });

  it('[BP-RIGHTS-INTAKE-001 US-24.3] no requester is verified while feature 21 authority is absent (consent boxes are never read)', async () => {
    const authority = new LocalePolicyRightsAuthorityService();
    await expect(
      authority.verify({
        tenantId: TENANT,
        organizationId: SCHOOL,
        requesterId: ACTOR,
        requesterKind: 'guardian',
        subjectRef: 's',
      }),
    ).resolves.toBe('unverified');
  });
});
