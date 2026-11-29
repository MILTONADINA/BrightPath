import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TimetableVersionWithdrawController } from './timetable-version-withdraw.controller';
import { TimetableVersionWithdrawService } from './timetable-version-withdraw.service';
import {
  ACTOR,
  DRAFT,
  INTENT,
  makePrisma,
  ORG,
  SCOPE,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

/**
 * INV-CONTRACT-023: POST :id/withdraw publishes `TimetableWithdrawalView`,
 * built from the whole timetable_withdrawals row (every column of
 * schema.prisma) the database function recorded.
 */
const FACT = '00000000-0000-4000-8000-000000000e92';
const fact = (notice: string | null) => ({
  id: FACT,
  tenant_id: TENANT,
  organization_id: ORG,
  version_id: VERSION,
  kind: 'withdraw',
  successor_version_id: null,
  effective_at: new Date('2026-12-01T08:00:00Z'),
  notice_message: notice,
  reason: 'Term closed early',
  actor_id: ACTOR,
  intent_id: INTENT,
  created_at: new Date('2026-11-30T08:00:00Z'),
});

describe('INV-CONTRACT-023 timetable withdrawal matches its published DTO', () => {
  it.each([
    ['with a notice and the draft retained', 'Timetable ends Friday', DRAFT],
    ['without a notice or a source draft', null, null],
  ])('withdraw (%s)', async (_label, notice, sourceDraft) => {
    const prisma = makePrisma();
    prisma.$queryRaw.mockResolvedValue([{ id: FACT }]);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue(fact(notice));
    prisma.timetable_versions.findFirst
      .mockResolvedValueOnce({
        id: VERSION,
        state: 'withdrawn',
        source_draft_id: sourceDraft,
      })
      .mockResolvedValueOnce({ id: DRAFT, state: 'draft' });
    const service = new TimetableVersionWithdrawService(
      selectHonouringPrisma(prisma) as never,
    );
    const body = await service.withdraw(ACTOR, TENANT, SCOPE, VERSION, {
      intent_id: INTENT,
      effective_at: '2026-12-01T08:00:00Z',
      reason: 'Term closed early',
      base_version: 1,
      ...(notice ? { notice_message: notice } : {}),
    });
    expect([body.applied, body.draft_retained]).toEqual([
      true,
      sourceDraft !== null,
    ]);
    expect(
      routeResponseMismatches(
        TimetableVersionWithdrawController,
        'withdraw',
        body,
      ),
    ).toEqual([]);
  });

  it('withdraw: documents the 201 Nest sends for a POST without @HttpCode', () => {
    const method = TimetableVersionWithdrawController.prototype.withdraw;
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
