import { draftSchedule, publishSchedule } from './work-leave-schedule.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  TENANT,
  uuid,
  writtenModels,
} from './work-leave-fixture.spec-helper';

const draft = {
  intent_id: uuid(1),
  staff_id: STAFF_ID,
  expected_version: 1,
  effective_from: '2026-04-06',
  notice_required: true,
  notice_ref: 'NOTICE-7',
  shifts: [{ day_of_week: 1, starts_local: '07:30', ends_local: '15:30' }],
};

describe('FR-003 a work schedule is a versioned plan, never time evidence', () => {
  it('drafts a new version without touching observations, timesheets, leave or payroll', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string; state?: string } }) => {
        if (a.where.intent_id) return null;
        if (a.where.state === 'PUBLISHED')
          return { id: uuid(5), effective_from: new Date('2026-03-02') };
        return { version: 1 };
      },
    );
    const out = await draftSchedule(f.deps, actor, draft);
    expect(out).toMatchObject({
      version: 2,
      state: 'DRAFT',
      prior_version_id: uuid(5),
      record_kind: 'SCHEDULED',
      notice_ref: 'NOTICE-7',
    });
    expect(writtenModels(f.prisma).sort()).toEqual([
      'scheduled_shifts',
      'work_schedule_versions',
    ]);
  });

  it('publishing preserves the prior effective schedule (no update of it)', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findFirst.mockImplementation(
      async (a: { where: { id?: string; state?: string } }) => {
        if (a.where.id)
          return {
            id: uuid(6),
            tenant_id: TENANT,
            organization_id: ORG,
            staff_id: STAFF_ID,
            version: 2,
            effective_from: new Date('2026-04-06'),
            state: 'DRAFT',
            prior_version_id: null,
            notice_required: true,
            notice_ref: 'N',
            publish_intent_id: null,
          };
        return { id: uuid(5), effective_from: new Date('2026-03-02') };
      },
    );
    await publishSchedule(f.deps, actor, uuid(6), { intent_id: uuid(7) });
    const call = f.prisma.work_schedule_versions.updateMany.mock.calls[0][0];
    expect(call.where).toMatchObject({ id: uuid(6), state: 'DRAFT' });
    expect(writtenModels(f.prisma)).toEqual(['work_schedule_versions']);
  });
});
