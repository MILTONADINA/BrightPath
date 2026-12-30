import { RightsCaseIntakeService } from './rights-case-intake.service';
import { PrivacyActor } from './privacy-rights-scope.helper';
import { rightsCaseDedupeKey } from './rights-case-policy.helper';
import { resolveSubjectKey } from './rights-subject-key.helper';

/**
 * DEC-ERASURE (decided 2026-11-18): staff-opened and subject-opened rights
 * cases key on the subject's profile id so they merge into one case.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const PROFILE = '22222222-2222-4222-8222-222222222222';
const LEARNER = '66666666-6666-4666-8666-666666666666';
const actor: PrivacyActor = {
  tenantId: TENANT,
  userId: '44444444-4444-4444-8444-444444444444',
  scope: { tenantWide: true, organizationIds: [] },
};

function reader(opts: {
  learner?: { profile_id: string } | null;
  profiles?: Array<{ id: string }>;
}) {
  return {
    students: { findFirst: jest.fn().mockResolvedValue(opts.learner ?? null) },
    profiles: { findMany: jest.fn().mockResolvedValue(opts.profiles ?? []) },
  };
}

describe('DEC-ERASURE staff intake keys on the subject profile id', () => {
  it('DEC-ERASURE an email naming one profile in the tenant resolves to that profile id', async () => {
    const prisma = reader({ profiles: [{ id: PROFILE }] });
    await expect(
      resolveSubjectKey(prisma as never, TENANT, ' Parent@School.example '),
    ).resolves.toBe(PROFILE);
    expect(prisma.profiles.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      email: { equals: 'Parent@School.example', mode: 'insensitive' },
    });
  });

  it('DEC-ERASURE an ambiguous email keeps the claim as the key', async () => {
    const prisma = reader({ profiles: [{ id: PROFILE }, { id: 'other' }] });
    await expect(
      resolveSubjectKey(prisma as never, TENANT, 'shared@school.example'),
    ).resolves.toBe('shared@school.example');
  });

  it('DEC-ERASURE a learner id or admission number resolves to the learner profile id, tenant-scoped', async () => {
    const byId = reader({ learner: { profile_id: PROFILE } });
    await expect(
      resolveSubjectKey(byId as never, TENANT, LEARNER),
    ).resolves.toBe(PROFILE);
    expect(byId.students.findFirst.mock.calls[0][0].where).toEqual({
      id: LEARNER,
      tenant_id: TENANT,
      profile_id: { not: null },
    });

    const byAdmission = reader({ learner: { profile_id: PROFILE } });
    await expect(
      resolveSubjectKey(byAdmission as never, TENANT, 'ADM-0042'),
    ).resolves.toBe(PROFILE);
    expect(byAdmission.students.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      admission_number: 'ADM-0042',
      profile_id: { not: null },
    });
  });

  it('DEC-ERASURE a staff-opened erasure case merges into the case the subject opened self-service', async () => {
    const selfKey = rightsCaseDedupeKey(TENANT, PROFILE, 'ERASURE');
    const tx = {
      rights_cases: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'case-self', dedupe_key: selfKey, status: 'RECEIVED' },
          ]),
        create: jest.fn(),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      ...reader({ learner: { profile_id: PROFILE } }),
      rights_cases: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const svc = new RightsCaseIntakeService(prisma as never);

    await expect(
      svc.open(actor, {
        intent_id: '55555555-5555-4555-8555-555555555555',
        case_type: 'ERASURE',
        intake_channel: 'SCHOOL_OFFICE',
        claimed_subject: 'ADM-0042',
      }),
    ).resolves.toEqual({ caseRef: 'case-self', status: 'RECEIVED' });
    expect(tx.rights_cases.findMany.mock.calls[0][0].where.dedupe_key).toBe(
      selfKey,
    );
    expect(tx.rights_cases.create).not.toHaveBeenCalled();
  });
});
