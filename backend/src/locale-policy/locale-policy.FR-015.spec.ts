import type { PrismaService } from '../prisma/prisma.service';
import { logicalRequestDigest } from '../common/graph-locale-policy-policy-helper';
import { NEUTRAL_RIGHTS_RECEIPT } from './dto/locale-policy-rights.dto';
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
 * FR-015 (BP-RIGHTS-INTAKE-001): identity-opaque intake. Duplicate, impostor,
 * guardian/agent, cross-tenant subject and inaccessible-channel cases expose no
 * subject existence and produce one case identity; the deadline clock origin is
 * recorded at the first attempt.
 */
const body = (over: Record<string, unknown> = {}) => ({
  intent_id: 'intent-rights-0001',
  organization_id: SCHOOL,
  right_kind: 'erasure' as const,
  requester_kind: 'subject' as const,
  subject_identifier: 'ADM-001',
  channel: 'portal' as const,
  ...over,
});

function service(db: ReturnType<typeof mockPrisma>) {
  return new LocalePolicyRightsIntakeService(
    db as unknown as PrismaService,
    new LocalePolicyRightsAuthorityService(),
  );
}

describe('FR-015 identity-opaque rights intake', () => {
  it('[BP-RIGHTS-INTAKE-001 FR-015] returns byte-identical receipts for existing, absent and cross-tenant subjects', async () => {
    const existing = mockPrisma();
    existing.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
    existing.students.findFirst.mockResolvedValue({ id: 'student-1' });
    existing.privacy_rights_cases.create.mockResolvedValue({ id: 'case-1' });
    const absent = mockPrisma();
    absent.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
    absent.privacy_rights_cases.create.mockResolvedValue({ id: 'case-2' });
    const crossTenant = mockPrisma();
    const receipts = await Promise.all([
      service(existing).open({ tenantId: TENANT, actorId: ACTOR }, body()),
      service(absent).open({ tenantId: TENANT, actorId: ACTOR }, body()),
      service(crossTenant).open({ tenantId: TENANT, actorId: ACTOR }, body()),
    ]);
    const serialised = receipts.map((r) => JSON.stringify(r));
    expect(new Set(serialised).size).toBe(1);
    expect(receipts[0]).toEqual(NEUTRAL_RIGHTS_RECEIPT);
    expect(crossTenant.privacy_rights_cases.create).not.toHaveBeenCalled();
  });

  it('[BP-RIGHTS-INTAKE-001 FR-015] one logical identity regardless of requester, intent or identifier spacing/case', () => {
    const a = logicalRequestDigest({
      tenantId: TENANT,
      organizationId: SCHOOL,
      rightKind: 'erasure',
      subjectIdentifier: 'ADM-001',
    });
    const b = logicalRequestDigest({
      tenantId: TENANT,
      organizationId: SCHOOL,
      rightKind: 'erasure',
      subjectIdentifier: ' adm-001 ',
    });
    const c = logicalRequestDigest({
      tenantId: TENANT,
      organizationId: SCHOOL,
      rightKind: 'access',
      subjectIdentifier: 'ADM-001',
    });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('[BP-RIGHTS-INTAKE-001 FR-015] reconciles a second requester into the existing case and appends the attempt', async () => {
    const db = mockPrisma();
    db.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
    db.privacy_rights_cases.findUnique.mockResolvedValue({
      id: 'case-1',
      any_verified: false,
    });
    await service(db).open(
      { tenantId: TENANT, actorId: OTHER_ACTOR },
      body({ requester_kind: 'guardian', intent_id: 'intent-rights-0002' }),
    );
    expect(db.privacy_rights_cases.create).not.toHaveBeenCalled();
    expect(db.privacy_rights_case_requests.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        case_id: 'case-1',
        requester_id: OTHER_ACTOR,
        requester_kind: 'guardian',
        authority_state: 'unverified',
      }),
    });
    expect(db.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'privacy.case.reconciled',
    );
  });

  it('[BP-RIGHTS-INTAKE-001 FR-015] records the clock origin and holds the case without a jurisdiction (no default deadline)', async () => {
    const db = mockPrisma();
    db.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
    db.students.findFirst.mockResolvedValue({ id: 'student-1' });
    db.privacy_rights_cases.create.mockResolvedValue({ id: 'case-1' });
    await service(db).open(
      { tenantId: TENANT, actorId: ACTOR },
      body({ channel: 'school_assisted' }),
    );
    const data = db.privacy_rights_cases.create.mock.calls[0][0].data;
    expect(data.clock_origin).toBeInstanceOf(Date);
    expect(data.deadline_policy_ref).toBeNull();
    expect(data.state).toBe('jurisdiction_pending');
    expect(
      db.privacy_rights_case_requests.create.mock.calls[0][0].data.channel,
    ).toBe('school_assisted');
  });

  it('[BP-RIGHTS-INTAKE-001 FR-015] stores no subject identifier, only the opaque subject reference and digest', async () => {
    const db = mockPrisma();
    db.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
    db.privacy_rights_cases.create.mockResolvedValue({ id: 'case-1' });
    await service(db).open({ tenantId: TENANT, actorId: ACTOR }, body());
    const data = db.privacy_rights_cases.create.mock.calls[0][0].data;
    expect(JSON.stringify(data)).not.toContain('ADM-001');
    expect(JSON.stringify(db.audit_logs.create.mock.calls)).not.toContain(
      'ADM-001',
    );
  });
});
