import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
import { TimetableVersionWithdrawService } from './timetable-version-withdraw.service';
import {
  ACTOR,
  DRAFT,
  INTENT,
  makePrisma,
  ORG,
  PUBLISHED_ROW,
  SCOPE,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

async function build() {
  const prisma = makePrisma();
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionPublishService,
      TimetableVersionWithdrawService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return {
    prisma,
    publish: module.get(TimetableVersionPublishService),
    withdraw: module.get(TimetableVersionWithdrawService),
  };
}

const refusal = (token: string) => new Error(`ERROR: ${token}`);
const input = { intent_id: INTENT, base_version: 1 };

/** Real service contracts; database constraint/concurrency evidence is separate. */
describe('feature 89 publication and withdrawal backend boundary', () => {
  it('BP-TIMETABLE-WITHDRAW-001 FR-017 NOT_PROVEN (the no-bypass refusals are enforced inside the public.timetable_version_withdraw and public.timetable_version_publish SQL bodies in supabase/migrations, which a jest test cannot execute because the $queryRaw boundary is doubled and this lane may not edit a migration; the four-operation independence it also names is asserted in FR-017.withdraw-no-bypass.spec.ts): withdrawal cannot promote a draft and supersession exposes validation refusals', async () => {
    const { prisma, publish, withdraw } = await build();
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'withdrawal-fact' }]);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      id: 'withdrawal-fact',
      version_id: VERSION,
      effective_at: new Date('2026-11-20T09:00:00Z'),
      notice_message: 'Use the corrected schedule',
      reason: 'Venue correction',
    });
    prisma.timetable_versions.findFirst
      .mockResolvedValueOnce({ state: 'withdrawn', source_draft_id: DRAFT })
      .mockResolvedValueOnce({ id: DRAFT });
    await expect(
      withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, {
        ...input,
        effective_at: '2026-11-20T09:00:00Z',
        reason: 'Venue correction',
      }),
    ).resolves.toMatchObject({ applied: true, draft_retained: true });
    const [sql, ...values] = prisma.$queryRaw.mock.calls[0];
    expect((sql as string[]).join('?')).toContain(
      'public.timetable_version_withdraw(',
    );
    expect((sql as string[]).join('?')).not.toContain(
      'timetable_version_publish',
    );
    expect(values.slice(0, 5)).toEqual([TENANT, ORG, VERSION, ACTOR, INTENT]);
    expect(
      prisma.timetable_withdrawals.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'withdrawal-fact',
      tenant_id: TENANT,
      organization_id: ORG,
    });
    for (const call of prisma.timetable_versions.findFirst.mock.calls) {
      expect(call[0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
      });
    }
    prisma.$queryRaw.mockRejectedValue(
      refusal('timetable.validation_required'),
    );
    await expect(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input),
    ).rejects.toMatchObject({
      response: { details: { errors: [{ type: 'validation_required' }] } },
    });
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0516-001 US-89.3 NOT_PROVEN (the single winner of two concurrent publishers is decided by the timetable exclusion constraint in supabase/migrations, which this spec cannot execute because the $queryRaw boundary is doubled and this lane may not edit a migration; utilisation completeness is stated in BP-TIMETABLE-DRAFT.proof.spec.ts): resource conflicts expose the resource and corrected publication has independent delivery states', async () => {
    const { prisma, publish } = await build();
    const resource = '00000000-0000-4000-8000-000000000701';
    for (const kind of ['room', 'staff', 'cohort']) {
      prisma.$queryRaw.mockRejectedValueOnce(
        refusal(`timetable.resource_conflict kind=${kind} id=${resource}`),
      );
      await expect(
        publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input),
      ).rejects.toMatchObject({
        response: {
          code: 'TIMETABLE.RESOURCE_CONFLICT',
          details: { resource_kind: kind, resource_id: resource },
        },
      });
    }
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
    const corrected = '00000000-0000-4000-8000-000000000702';
    prisma.$queryRaw.mockResolvedValueOnce([{ id: corrected }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue({
      ...PUBLISHED_ROW,
      id: corrected,
      version_no: 2,
      supersedes: VERSION,
    });
    await expect(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input),
    ).resolves.toMatchObject({
      id: corrected,
      version_no: 2,
      provenance: { supersedes: VERSION },
    });
    expect(
      prisma.timetable_versions.findFirstOrThrow.mock.calls[0][0].where,
    ).toEqual({ id: corrected, tenant_id: TENANT, organization_id: ORG });
    prisma.timetable_versions.findFirst.mockResolvedValue({ id: corrected });
    const updated_at = new Date('2026-11-20T09:00:00Z');
    prisma.timetable_deliveries.findMany.mockResolvedValue([
      { id: 'delivery-1', recipient_id: ACTOR, state: 'sent', updated_at },
      { id: 'delivery-2', recipient_id: DRAFT, state: 'failed', updated_at },
    ]);
    const deliveries = await publish.deliveries(
      ACTOR,
      TENANT,
      SCOPE,
      corrected,
      {},
    );
    expect(deliveries.data.map((row) => row.state)).toEqual(['sent', 'failed']);
    expect(prisma.timetable_deliveries.findMany.mock.calls[0][0].where).toEqual(
      { tenant_id: TENANT, organization_id: ORG, version_id: corrected },
    );
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
  });
});
