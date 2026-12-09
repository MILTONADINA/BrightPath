import { Test, type TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { TimetableVersionExceptionDto } from './dto/timetable-version.dto';
import { TimetableVersionExceptionService } from './timetable-version-exception.service';
import {
  ACTOR,
  DRAFT,
  INTENT,
  makePrisma,
  ORG,
  POLICY,
  POLICY_ID,
  SCOPE,
  TENANT,
} from './timetable-version.spec-helper';

const OTHER = '00000000-0000-4000-8000-000000000099';
const body: TimetableVersionExceptionDto = {
  intent_id: INTENT,
  slot_no_a: 1,
  slot_no_b: 4,
  cohort_id: '00000000-0000-4000-8000-000000000501',
  reason: 'Approved accommodation',
  offering_version_ids: [
    '00000000-0000-4000-8000-000000000901',
    '00000000-0000-4000-8000-000000000902',
  ],
  accommodation_version: 1,
  expires_at: '2099-01-31T00:00:00Z',
};
const stored = {
  id: '00000000-0000-4000-8000-000000000903',
  tenant_id: TENANT,
  organization_id: ORG,
  intent_id: INTENT,
  version_id: DRAFT,
  slot_no_a: body.slot_no_a,
  slot_no_b: body.slot_no_b,
  resource_id: body.cohort_id,
  reviewer_id: ACTOR,
  reason: body.reason,
  offering_versions: body.offering_version_ids,
  policy_version_id: POLICY_ID,
  accommodation_version: body.accommodation_version,
  expires_at: new Date(body.expires_at),
};
const conflict = {
  response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
  status: 409,
};
const unique = new Prisma.PrismaClientKnownRequestError('duplicate intent', {
  code: 'P2002',
  clientVersion: 'test',
});

interface Attack {
  field: string;
  actor?: string;
  draft?: string;
  changes?: Partial<TimetableVersionExceptionDto>;
}
const attacks: Attack[] = [
  { field: 'draft', draft: OTHER },
  { field: 'expiry', changes: { expires_at: '2099-02-01T00:00:00Z' } },
  { field: 'accommodation', changes: { accommodation_version: 2 } },
  { field: 'offerings', changes: { offering_version_ids: [OTHER] } },
  {
    field: 'offering count',
    changes: { offering_version_ids: [body.offering_version_ids[0]] },
  },
  {
    field: 'offering order',
    changes: { offering_version_ids: [...body.offering_version_ids].reverse() },
  },
  { field: 'actor', actor: OTHER },
  { field: 'first slot', changes: { slot_no_a: 3 } },
  { field: 'second slot', changes: { slot_no_b: 5 } },
  { field: 'cohort', changes: { cohort_id: OTHER } },
  { field: 'reason', changes: { reason: 'Changed reason' } },
];

/** Prisma-delegate behavioural probes only, not PostgreSQL integration evidence. */
describe('FR-018 exception_record binds the complete request identity', () => {
  let module: TestingModule;
  let service: TimetableVersionExceptionService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();
    prisma.timetable_clash_exceptions.findFirst.mockImplementation(
      ({ where, select }: Prisma.timetable_clash_exceptionsFindFirstArgs) => {
        if (
          where?.tenant_id !== stored.tenant_id ||
          where.organization_id !== stored.organization_id ||
          where.intent_id !== stored.intent_id
        )
          return Promise.resolve(null);
        return Promise.resolve(
          Object.fromEntries(
            Object.keys(select ?? {}).map((key) => [
              key,
              Reflect.get(stored, key),
            ]),
          ),
        );
      },
    );
    prisma.timetable_versions.findFirst.mockResolvedValue({
      policy_version_id: POLICY_ID,
    });
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
    prisma.timetable_clash_exceptions.create.mockResolvedValue(stored);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    prisma.audit_logs.create.mockResolvedValue({});
    prisma.$queryRaw.mockResolvedValue([
      {
        report: [
          {
            type: 'class_collision',
            slot_no: body.slot_no_a,
            other_slot_no: body.slot_no_b,
            resource_id: body.cohort_id,
          },
        ],
      },
    ]);
    module = await Test.createTestingModule({
      providers: [
        TimetableVersionExceptionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TimetableVersionExceptionService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('an exact replay returns the full recorded result without another effect', async () => {
    prisma.timetable_clash_exceptions.findFirst.mockResolvedValueOnce(null);
    const result = await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    expect(result).toEqual({
      id: stored.id,
      version_id: DRAFT,
      slot_no_a: body.slot_no_a,
      slot_no_b: body.slot_no_b,
      cohort_id: body.cohort_id,
      reviewer_id: ACTOR,
      policy_version_id: POLICY_ID,
      accommodation_version: body.accommodation_version,
      expires_at: stored.expires_at.toISOString(),
    });
    await expect(
      service.record(ACTOR, TENANT, SCOPE, DRAFT, body),
    ).resolves.toEqual(result);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.timetable_clash_exceptions.create).toHaveBeenCalledTimes(1);
    expect(prisma.timetable_versions.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it.each(attacks)(
    'refuses changed $field on a recorded intent without any effect',
    async ({ actor, draft, changes }) => {
      await expect(
        service.record(actor ?? ACTOR, TENANT, SCOPE, draft ?? DRAFT, {
          ...body,
          ...changes,
        }),
      ).rejects.toMatchObject(conflict);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
      expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it.each(attacks)(
    'refuses changed $field in the unique-race winner without any committed effect',
    async ({ actor, draft, changes }) => {
      const request = { ...body, ...changes };
      prisma.timetable_policy_versions.findFirst.mockResolvedValue({
        ...POLICY,
        accommodation_version: request.accommodation_version,
      });
      prisma.$queryRaw.mockResolvedValue([
        {
          report: [
            {
              type: 'class_collision',
              slot_no: request.slot_no_a,
              other_slot_no: request.slot_no_b,
              resource_id: request.cohort_id,
            },
          ],
        },
      ]);
      prisma.timetable_clash_exceptions.findFirst.mockResolvedValueOnce(null);
      prisma.$transaction.mockRejectedValueOnce(unique);
      await expect(
        service.record(actor ?? ACTOR, TENANT, SCOPE, draft ?? DRAFT, request),
      ).rejects.toMatchObject(conflict);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
      expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
      expect(prisma.timetable_clash_exceptions.findFirst).toHaveBeenCalledTimes(
        2,
      );
    },
  );

  it('an exact unique-race winner replays its recorded result', async () => {
    const expected = await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    prisma.timetable_clash_exceptions.findFirst.mockResolvedValueOnce(null);
    prisma.$transaction.mockRejectedValueOnce(unique);
    await expect(
      service.record(ACTOR, TENANT, SCOPE, DRAFT, body),
    ).resolves.toEqual(expected);
    expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('looks up the intent only inside the resolved tenant and school', async () => {
    await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    expect(prisma.timetable_clash_exceptions.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, organization_id: ORG, intent_id: INTENT },
      select: expect.objectContaining({ version_id: true, reviewer_id: true }),
    });
  });

  it('does not replay an intent through a revoked school scope', async () => {
    await expect(
      service.record(
        ACTOR,
        TENANT,
        { tenantWide: false, organizationIds: [OTHER] },
        DRAFT,
        body,
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(prisma.timetable_clash_exceptions.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not replay an intent through another tenant', async () => {
    await expect(
      service.record(ACTOR, OTHER, SCOPE, DRAFT, body),
    ).rejects.toMatchObject({ status: 403 });
    expect(prisma.timetable_clash_exceptions.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
