import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TimetableVersionExceptionController } from './timetable-version-exception.controller';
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

/**
 * INV-CONTRACT-023: POST :id/exceptions publishes `TimetableExceptionView`.
 * The double returns whole timetable_clash_exceptions rows (every column of
 * schema.prisma); the select wrapper narrows them as production does.
 */
const COHORT = '00000000-0000-4000-8000-000000000c01';
const body = {
  intent_id: INTENT,
  slot_no_a: 1,
  slot_no_b: 2,
  cohort_id: COHORT,
  reason: 'Approved accommodation',
  offering_version_ids: ['00000000-0000-4000-8000-000000000c91'],
  accommodation_version: 1,
  expires_at: '2099-01-31T00:00:00Z',
};
const row = {
  id: '00000000-0000-4000-8000-000000000e91',
  tenant_id: TENANT,
  organization_id: ORG,
  version_id: DRAFT,
  slot_no_a: 1,
  slot_no_b: 2,
  resource_kind: 'cohort',
  resource_id: COHORT,
  reviewer_id: ACTOR,
  reason: 'Approved accommodation',
  offering_versions: body.offering_version_ids,
  policy_version_id: POLICY_ID,
  accommodation_version: 1,
  expires_at: new Date('2099-01-31T00:00:00Z'),
  intent_id: INTENT,
  created_at: new Date('2026-09-02T09:00:00Z'),
};

describe('INV-CONTRACT-023 timetable clash exception matches its published DTO', () => {
  it('record: the written exception and the intent replay', async () => {
    const prisma = makePrisma();
    prisma.timetable_clash_exceptions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row);
    prisma.timetable_versions.findFirst.mockResolvedValue({
      policy_version_id: POLICY_ID,
    });
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
    prisma.timetable_clash_exceptions.create.mockResolvedValue(row);
    prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
    prisma.audit_logs.create.mockResolvedValue({});
    prisma.$queryRaw.mockResolvedValue([
      {
        report: [
          {
            type: 'class_collision',
            slot_no: 1,
            other_slot_no: 2,
            resource_id: COHORT,
          },
        ],
      },
    ]);
    const service = new TimetableVersionExceptionService(
      selectHonouringPrisma(prisma) as never,
    );
    const first = await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    const replay = await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    expect(prisma.timetable_clash_exceptions.create).toHaveBeenCalledTimes(1);
    expect(replay).toEqual(first);
    expect(
      [first, replay].flatMap((value) =>
        routeResponseMismatches(
          TimetableVersionExceptionController,
          'record',
          value,
        ),
      ),
    ).toEqual([]);
  });

  it('record: documents the 201 Nest sends for a POST without @HttpCode', () => {
    const method = TimetableVersionExceptionController.prototype.record;
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, method)).toBeUndefined();
    const statuses = Object.keys(
      (Reflect.getMetadata('swagger/apiResponse', method) ?? {}) as Record<
        string,
        unknown
      >,
    );
    expect(statuses.filter((status) => /^2\d\d$/.test(status))).toEqual([
      '201',
    ]);
  });
});
