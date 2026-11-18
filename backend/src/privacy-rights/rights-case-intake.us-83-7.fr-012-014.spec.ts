import { Prisma } from '@prisma/client';
import { RightsCaseIntakeService } from './rights-case-intake.service';
import { PrivacyActor } from './privacy-rights-scope.helper';
import { rightsCaseDedupeKey } from './rights-case-policy.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const actor: PrivacyActor = {
  tenantId: TENANT,
  userId: '44444444-4444-4444-8444-444444444444',
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const dto = {
  intent_id: '55555555-5555-4555-8555-555555555555',
  case_type: 'ACCESS' as const,
  intake_channel: 'SCHOOL_OFFICE' as const,
  claimed_subject: 'Ann@School.example',
};

function prismaMock() {
  const tx = {
    rights_cases: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    // DEC-ERASURE subject-key resolution: these claims name nobody here.
    students: { findFirst: jest.fn().mockResolvedValue(null) },
    profiles: { findMany: jest.fn().mockResolvedValue([]) },
    rights_cases: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(
      async (fn: (t: typeof tx) => unknown): Promise<unknown> => fn(tx),
    ),
  };
  return { prisma, tx };
}

describe('US-83.7 / FR-014 identity-opaque intake (RightsCaseIntakeService)', () => {
  it('opens one case, stores only the digest, files it in the scoped school and audits in-transaction', async () => {
    const { prisma, tx } = prismaMock();
    tx.rights_cases.create.mockResolvedValue({ id: 'case-new' });
    const svc = new RightsCaseIntakeService(prisma as never);
    await expect(svc.open(actor, dto)).resolves.toEqual({
      caseRef: 'case-new',
      status: 'RECEIVED',
    });
    const data = tx.rights_cases.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      requester_authority: 'UNVERIFIED',
    });
    expect(JSON.stringify(data)).not.toContain('Ann@School.example');
    expect(data).not.toHaveProperty('deadline_at');
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'privacy.rights_case.opened',
    });
  });

  it('a duplicate reconciles into the open case with the identical acknowledgement shape', async () => {
    const { prisma, tx } = prismaMock();
    const key = rightsCaseDedupeKey(TENANT, dto.claimed_subject, 'ACCESS');
    tx.rights_cases.findMany.mockResolvedValue([
      { id: 'case-1', dedupe_key: key, status: 'RECEIVED' },
    ]);
    const svc = new RightsCaseIntakeService(prisma as never);
    await expect(
      svc.open(actor, { ...dto, claimed_subject: ' ann@school.example' }),
    ).resolves.toEqual({
      caseRef: 'case-1',
      status: 'RECEIVED',
    });
    expect(tx.rights_cases.create).not.toHaveBeenCalled();
    expect(tx.rights_cases.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      status: { not: 'CLOSED' },
    });
  });

  it('replays the same intent and refuses an intent reused for another request', async () => {
    const { prisma } = prismaMock();
    const key = rightsCaseDedupeKey(TENANT, dto.claimed_subject, 'ACCESS');
    prisma.rights_cases.findFirst.mockResolvedValue({
      id: 'case-1',
      dedupe_key: key,
    });
    const svc = new RightsCaseIntakeService(prisma as never);
    await expect(svc.open(actor, dto)).resolves.toEqual({
      caseRef: 'case-1',
      status: 'RECEIVED',
    });
    await expect(
      svc.open(actor, { ...dto, case_type: 'ERASURE' }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('converges on the winner of a concurrent intake race', async () => {
    const { prisma } = prismaMock();
    const key = rightsCaseDedupeKey(TENANT, dto.claimed_subject, 'ACCESS');
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    prisma.rights_cases.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'case-w', dedupe_key: key });
    const svc = new RightsCaseIntakeService(prisma as never);
    await expect(svc.open(actor, dto)).resolves.toEqual({
      caseRef: 'case-w',
      status: 'RECEIVED',
    });
  });

  it('refuses filing under a school outside the handler scope with the not-found code', async () => {
    const { prisma } = prismaMock();
    const svc = new RightsCaseIntakeService(prisma as never);
    await expect(
      svc.open(actor, {
        ...dto,
        organization_id: '99999999-9999-4999-8999-999999999999',
      }),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.SUBJECT.UNRESOLVED' },
    });
  });
});

describe('FR-012 case reads are tenant- and school-predicated and bounded', () => {
  it('lists at most 100 with the scope predicate', async () => {
    const { prisma } = prismaMock();
    prisma.rights_cases.findMany.mockResolvedValue([]);
    prisma.rights_cases.count.mockResolvedValue(0);
    const svc = new RightsCaseIntakeService(prisma as never);
    await svc.list(actor, { limit: 100 });
    const args = prisma.rights_cases.findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(args.where.tenant_id).toBe(TENANT);
    // NULL organization_id is never a wildcard for a school-scoped handler.
    expect(args.where.organization_id).toEqual({ in: [SCHOOL] });
    expect(JSON.stringify(args.where)).not.toContain('null');
    expect(args.select).not.toHaveProperty('subject_digest');
  });
  it('an unknown or out-of-scope case is the same 404', async () => {
    const { prisma } = prismaMock();
    const svc = new RightsCaseIntakeService(prisma as never);
    await expect(svc.get(actor, 'missing')).rejects.toMatchObject({
      response: { code: 'RIGHTS.SUBJECT.UNRESOLVED' },
    });
  });
});
