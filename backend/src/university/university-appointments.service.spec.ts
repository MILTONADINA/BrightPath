// Spec: features/feature-62-institution-model.md FR-018 (BP-TERTIARY-UNIT-APPOINT-001).
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityAppointmentsService } from './university-appointments.service';
import type { StaffLeafAssignmentReader } from './university-staff-assignment.reader';
import {
  ACTOR,
  FACULTY,
  SCHOOL_A,
  STAFF,
  TENANT,
  allowAllGrants,
  expectCode,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const ctx = tertiaryContext([SCHOOL_A]);
const UNIT_V = intent(7001);
const reader: StaffLeafAssignmentReader = {
  currentAssignment: jest.fn().mockResolvedValue({
    id: intent(7002),
    effectiveFrom: new Date('2026-01-01'),
    effectiveTo: null,
  }),
};
const policy = {
  evaluate: jest.fn().mockResolvedValue({
    qualified: true,
    conflictFree: true,
    policyRef: 'office-policy-v2',
  }),
};
const dto = {
  organization_id: SCHOOL_A,
  intent_id: intent(70),
  office_code: 'DEAN' as const,
  unit_kind: 'faculty' as const,
  unit_version_id: UNIT_V,
  staff_id: STAFF,
  effective_from: '2026-12-01T00:00:00Z',
};
const row = (over: Record<string, unknown> = {}) => ({
  id: intent(7100),
  organization_id: SCHOOL_A,
  stable_id: intent(7300),
  version_no: 1,
  supersedes_id: null,
  office_code: 'DEAN',
  unit_kind: 'faculty',
  unit_stable_id: FACULTY,
  faculty_version_id: UNIT_V,
  department_version_id: null,
  staff_id: STAFF,
  policy_ref: 'p',
  effective_from: new Date('2026-12-01T00:00:00Z'),
  effective_to: null,
  ended_at: null,
  ended_by: null,
  end_reason: null,
  created_at: new Date('2026-11-01T00:00:00Z'),
  ...over,
});
const P2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 't',
  });

function setup() {
  const prisma = tertiaryPrisma();
  prisma.faculty_versions.findFirst
    .mockResolvedValueOnce({
      stable_id: FACULTY,
      publication_state: 'published',
    })
    .mockResolvedValueOnce({ id: UNIT_V });
  prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
  prisma.academic_office_appointments.create.mockImplementation(({ data }) =>
    Promise.resolve(row(data)),
  );
  const service = new UniversityAppointmentsService(
    prisma as unknown as PrismaService,
    allowAllGrants(),
    policy as never,
    reader,
  );
  return { prisma, service };
}

async function recordedDigest(): Promise<string> {
  const { prisma, service } = setup();
  await service.record(ctx, dto);
  return prisma.academic_office_appointments.create.mock.calls[0][0].data
    .intent_digest as string;
}

describe('FR-018 appointments: replay, race, end and list paths', () => {
  it('replays the same intent from the stored row and refuses different content', async () => {
    const digest = await recordedDigest();
    const { prisma, service } = setup();
    prisma.academic_office_appointments.findFirst.mockResolvedValue(
      row({ intent_digest: digest }),
    );
    await expect(service.record(ctx, dto)).resolves.toMatchObject({
      id: intent(7100),
      authority_effect: 'none',
    });
    expect(prisma.academic_office_appointments.create).not.toHaveBeenCalled();
    expect(prisma.academic_office_appointments.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        intent_id: dto.intent_id,
      },
    });
    prisma.academic_office_appointments.findFirst.mockResolvedValue(
      row({ intent_digest: 'other' }),
    );
    await expectCode(service.record(ctx, dto), 'TERTIARY.INTENT.CONFLICT');
  });

  it('a lost race replays the winner, else is a version conflict; other errors propagate', async () => {
    const digest = await recordedDigest();
    let h = setup();
    h.prisma.$transaction.mockRejectedValueOnce(P2002());
    h.prisma.academic_office_appointments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row({ intent_digest: digest }));
    await expect(h.service.record(ctx, dto)).resolves.toMatchObject({
      id: intent(7100),
    });

    h = setup();
    h.prisma.$transaction.mockRejectedValueOnce(P2002());
    h.prisma.academic_office_appointments.findFirst.mockResolvedValue(null);
    await expectCode(h.service.record(ctx, dto), 'TERTIARY.VERSION.CONFLICT');

    h = setup();
    const boom = new Error('down');
    h.prisma.$transaction.mockRejectedValueOnce(boom);
    await expect(h.service.record(ctx, dto)).rejects.toBe(boom);
  });

  it('end of an unknown or out-of-scope appointment is not found and writes nothing', async () => {
    const { prisma, service } = setup();
    prisma.academic_office_appointments.findFirst.mockResolvedValue(null);
    await expect(
      service.end(ctx, intent(7100), {
        intent_id: intent(71),
        end_reason: 'x',
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(
      prisma.academic_office_appointments.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('an already-ended appointment replays the same end and refuses a different one', async () => {
    const { prisma, service } = setup();
    prisma.academic_office_appointments.findFirst.mockResolvedValue({
      organization_id: SCHOOL_A,
    });
    prisma.academic_office_appointments.updateMany.mockResolvedValue({
      count: 0,
    });
    prisma.academic_office_appointments.findFirstOrThrow.mockResolvedValue(
      row({ ended_at: new Date(), ended_by: ACTOR, end_reason: 'term ended' }),
    );
    await expect(
      service.end(ctx, intent(7100), {
        intent_id: intent(71),
        end_reason: ' term ended ',
      }),
    ).resolves.toMatchObject({ end_reason: 'term ended' });
    await expectCode(
      service.end(ctx, intent(7100), {
        intent_id: intent(72),
        end_reason: 'other',
      }),
      'TERTIARY.VERSION.CONFLICT',
    );
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('lists one leaf with optional filters, a cursor and a keyset page', async () => {
    const { prisma, service } = setup();
    prisma.academic_office_appointments.findMany.mockResolvedValue([
      row({ id: intent(1) }),
      row({ id: intent(2) }),
      row({ id: intent(3) }),
    ]);
    const page = await service.list(ctx, {
      organization_id: SCHOOL_A,
      unit_stable_id: FACULTY,
      staff_id: STAFF,
      cursor: intent(9),
      limit: 2,
    } as never);
    expect(prisma.academic_office_appointments.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        unit_stable_id: FACULTY,
        staff_id: STAFF,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      cursor: { id: intent(9) },
      skip: 1,
      take: 3,
    });
    expect(page.meta).toEqual({
      limit: 2,
      hasMore: true,
      nextCursor: intent(2),
    });
    expect(page.data).toHaveLength(2);

    prisma.academic_office_appointments.findMany.mockResolvedValue([]);
    await service.list(ctx, { organization_id: SCHOOL_A } as never);
    expect(
      prisma.academic_office_appointments.findMany.mock.calls[1][0],
    ).toMatchObject({
      where: { tenant_id: TENANT, organization_id: SCHOOL_A },
    });
    expect(
      prisma.academic_office_appointments.findMany.mock.calls[1][0],
    ).not.toHaveProperty('cursor');
  });
});
