import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionUtilizationService } from './timetable-version-utilization.service';
import { TimetableVersionPolicyService } from './timetable-version-policy.service';
import {
  ACTOR,
  INTENT,
  makePrisma,
  ORG,
  PERIOD,
  POLICY,
  POLICY_ID,
  PUBLISHED_ROW,
  SCOPE,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

async function build() {
  const prisma = makePrisma();
  prisma.terms.findFirst.mockResolvedValue({
    start_date: new Date('2026-09-01T00:00:00Z'),
    end_date: new Date('2026-12-15T00:00:00Z'),
  });
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    version_id: VERSION,
    pointer_version: 2,
  });
  prisma.timetable_versions.findFirst.mockResolvedValue(PUBLISHED_ROW);
  prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
  prisma.timetable_withdrawals.findFirst.mockResolvedValue(null);
  prisma.$queryRaw.mockResolvedValue([
    { resource_kind: 'room', resources: 3, reserved_minutes: 1200 },
  ]);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionUtilizationService,
      TimetableVersionPolicyService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return {
    prisma,
    service: module.get(TimetableVersionUtilizationService),
    policies: module.get(TimetableVersionPolicyService),
  };
}

const query = { period_id: PERIOD, from: '2026-09-07', to: '2026-09-30' };

describe('FR-007 utilization states scope, interval, source versions and completeness', () => {
  it('FR-007 a report with every source current is labelled complete and names scope, interval and sources', async () => {
    const { service } = await build();
    const report = await service.report(ACTOR, TENANT, SCOPE, query);
    expect(report).toEqual({
      scope: { organization_id: ORG, period_id: PERIOD },
      interval: {
        from: '2026-09-07',
        to: '2026-09-30',
        timezone: 'Africa/Nairobi',
      },
      source_versions: {
        published_version_id: VERSION,
        published_version_no: 1,
        published_policy_version_id: POLICY_ID,
        current_policy_version_id: POLICY_ID,
        pointer_version: 2,
      },
      completeness: { complete: true, reasons: [] },
      totals: [{ resource_kind: 'room', resources: 3, reserved_minutes: 1200 }],
    });
  });

  it('FR-007 / US-89.3 an omitted source (nothing published) is never labelled complete', async () => {
    const { prisma, service } = await build();
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
      version_id: null,
      pointer_version: 3,
    });
    const report = await service.report(ACTOR, TENANT, SCOPE, query);
    expect(report.completeness).toEqual({
      complete: false,
      reasons: ['no_published_version'],
    });
    expect(report.totals).toEqual([]);
    expect(report.source_versions.published_version_id).toBeNull();
  });

  it('FR-007 / US-89.3 a stale source (policy changed after publication) is not complete', async () => {
    const { prisma, service } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      id: 'policy-2',
    });
    const report = await service.report(ACTOR, TENANT, SCOPE, query);
    expect(report.completeness).toEqual({
      complete: false,
      reasons: ['stale_policy_source'],
    });
    expect(report.source_versions).toMatchObject({
      published_policy_version_id: POLICY_ID,
      current_policy_version_id: 'policy-2',
    });
  });

  it('FR-007 an interval outside the period, a missing policy or a pending withdrawal each make it incomplete', async () => {
    const { prisma, service } = await build();
    const outside = await service.report(ACTOR, TENANT, SCOPE, {
      ...query,
      to: '2027-02-01',
    });
    expect(outside.completeness.reasons).toEqual(['interval_outside_period']);
    expect(outside.totals).toEqual([]);
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(null);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({ id: 'w1' });
    const report = await service.report(ACTOR, TENANT, SCOPE, query);
    expect(report.completeness.complete).toBe(false);
    expect(report.completeness.reasons).toEqual([
      'policy_missing',
      'withdrawal_scheduled',
    ]);
  });

  it('FR-007 only reservations of the published version in this tenant and school are counted', async () => {
    const { prisma, service } = await build();
    await service.report(ACTOR, TENANT, SCOPE, query);
    const values = prisma.$queryRaw.mock.calls[0].slice(1);
    expect(values).toEqual(
      expect.arrayContaining([TENANT, ORG, VERSION, 'Africa/Nairobi']),
    );
    expect((prisma.$queryRaw.mock.calls[0][0] as string[]).join('?')).toContain(
      'released_at IS NULL',
    );
  });

  it('FR-007 an unknown academic period is not found', async () => {
    const { prisma, service } = await build();
    prisma.terms.findFirst.mockResolvedValue(null);
    await expect(
      service.report(ACTOR, TENANT, SCOPE, query),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.TIMETABLE_VERSION_NOT_FOUND },
    });
  });
});

describe('LB-07 / FR-001 the school policy has no default and is versioned append-only', () => {
  const dto = {
    intent_id: INTENT,
    allocation_model: 'fixed_cohort' as const,
    collision_rule: 'reject' as const,
    margin_before_min: 5,
    margin_after_min: 0,
    notice_minutes: 30,
    custody_minutes: 720,
    accommodation_version: 1,
    max_slots_per_version: 2000,
    max_slots_per_request: 500,
  };

  it('current refuses with POLICY_NOT_CONFIGURED until a version exists', async () => {
    const { prisma, policies } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(null);
    await expect(policies.current(ACTOR, TENANT, SCOPE)).rejects.toMatchObject({
      response: { code: ErrorCode.TIMETABLE_POLICY_NOT_CONFIGURED },
    });
  });

  it('create appends the next version number with the school-supplied values and the recorded slot limits', async () => {
    const { prisma, policies } = await build();
    prisma.timetable_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 4 });
    prisma.timetable_policy_versions.create.mockResolvedValue({
      ...POLICY,
      version_no: 5,
    });
    await policies.create(ACTOR, TENANT, SCOPE, dto);
    expect(
      prisma.timetable_policy_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      version_no: 5,
      intent_id: INTENT,
      created_by: ACTOR,
      max_slots_per_version: 2000,
      max_slots_per_request: 500,
      custody_minutes: 720,
    });
  });

  it('create replays the same intent and rejects a different request on the same intent', async () => {
    const { prisma, policies } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      ...dto,
      version_no: 2,
    });
    expect((await policies.create(ACTOR, TENANT, SCOPE, dto)).version_no).toBe(
      2,
    );
    expect(prisma.timetable_policy_versions.create).not.toHaveBeenCalled();
    await expect(
      policies.create(ACTOR, TENANT, SCOPE, { ...dto, notice_minutes: 99 }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('create refuses a per-request limit above the per-version limit', async () => {
    const { policies } = await build();
    await expect(
      policies.create(ACTOR, TENANT, SCOPE, {
        ...dto,
        max_slots_per_version: 100,
        max_slots_per_request: 200,
      }),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.TIMETABLE_SLOT_LIMIT },
    });
  });
});
