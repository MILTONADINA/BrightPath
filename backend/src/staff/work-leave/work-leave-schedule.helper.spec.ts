import { Prisma } from '@prisma/client';
import { draftSchedule, publishSchedule } from './work-leave-schedule.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  OTHER_ORG,
  STAFF_ID,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const draftBody = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: uuid(1),
    staff_id: STAFF_ID,
    expected_version: 0,
    effective_from: '2026-05-01',
    notice_required: false,
    shifts: [{ day_of_week: 1, starts_local: '08:00', ends_local: '16:00' }],
    ...over,
  }) as never;
const version = (over: Record<string, unknown> = {}) => ({
  id: 'sv',
  tenant_id: TENANT,
  organization_id: ORG,
  staff_id: STAFF_ID,
  version: 1,
  effective_from: d('2026-05-01'),
  state: 'DRAFT',
  prior_version_id: null,
  notice_required: false,
  notice_ref: null,
  publish_intent_id: null,
  ...over,
});

describe('draftSchedule', () => {
  it('replays the same intent and refuses an inverted shift', async () => {
    const f = fakeDeps();
    await expect(
      draftSchedule(
        f.deps,
        actor,
        draftBody({
          shifts: [
            { day_of_week: 1, starts_local: '16:00', ends_local: '08:00' },
          ],
        }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    f.prisma.work_schedule_versions.findFirst.mockResolvedValue(
      version({ request_digest: requestDigest(draftBody()) }),
    );
    await expect(
      draftSchedule(f.deps, actor, draftBody()),
    ).resolves.toMatchObject({ id: 'sv' });
    expect(f.prisma.work_schedule_versions.create).not.toHaveBeenCalled();
  });

  it('drafts version 1 with its shifts and drops a notice ref when no notice is required', async () => {
    const f = fakeDeps();
    await draftSchedule(f.deps, actor, draftBody({ notice_ref: 'N-1' }));
    expect(
      f.prisma.work_schedule_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      version: 1,
      state: 'DRAFT',
      notice_ref: null,
      organization_id: ORG,
    });
    expect(f.prisma.scheduled_shifts.createMany.mock.calls[0][0].data).toEqual([
      {
        tenant_id: TENANT,
        organization_id: ORG,
        schedule_version_id: 'work_schedule_versions-new',
        day_of_week: 1,
        starts_local: '08:00',
        ends_local: '16:00',
      },
    ]);
    expect(auditedTypes(f.audit)).toEqual(['employment.schedule.drafted']);
  });

  it('maps a concurrent version collision to stale and rethrows other errors', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      draftSchedule(f.deps, actor, draftBody()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    f.prisma.work_schedule_versions.create.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(draftSchedule(f.deps, actor, draftBody())).rejects.toThrow(
      'db down',
    );
  });
});

describe('publishSchedule', () => {
  it('answers 404 outside the tenant and refuses another school', async () => {
    const f = fakeDeps();
    await expect(
      publishSchedule(f.deps, actor, 'sv', { intent_id: uuid(2) } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    f.prisma.work_schedule_versions.findFirst.mockResolvedValue(
      version({ organization_id: OTHER_ORG }),
    );
    await expect(
      publishSchedule(f.deps, actor, 'sv', { intent_id: uuid(2) } as never),
    ).rejects.toBeDefined();
    expect(f.prisma.work_schedule_versions.updateMany).not.toHaveBeenCalled();
  });

  it('replays a publish under the same intent and refuses a different one', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findFirst.mockResolvedValue(
      version({ state: 'PUBLISHED', publish_intent_id: uuid(2) }),
    );
    await expect(
      publishSchedule(f.deps, actor, 'sv', { intent_id: uuid(2) } as never),
    ).resolves.toMatchObject({ state: 'PUBLISHED' });
    await expect(
      publishSchedule(f.deps, actor, 'sv', { intent_id: uuid(3) } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.STATE.INVALID' });
  });

  it('refuses a draft not after the effective published schedule', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findFirst
      .mockResolvedValueOnce(version())
      .mockResolvedValueOnce({ id: 'pub', effective_from: d('2026-06-01') });
    await expect(
      publishSchedule(f.deps, actor, 'sv', { intent_id: uuid(2) } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECTIVE.OVERLAP' });
  });

  it('publishes a draft linking the prior schedule; a lost draft CAS is refused', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findFirst
      .mockResolvedValueOnce(version())
      .mockResolvedValueOnce({ id: 'pub', effective_from: d('2026-01-01') });
    await expect(
      publishSchedule(f.deps, actor, 'sv', { intent_id: uuid(2) } as never),
    ).resolves.toMatchObject({ state: 'PUBLISHED', prior_version_id: 'pub' });
    expect(
      f.prisma.work_schedule_versions.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      state: 'DRAFT',
      tenant_id: TENANT,
      organization_id: ORG,
    });
    expect(auditedTypes(f.audit)).toEqual(['employment.schedule.published']);
    f.prisma.work_schedule_versions.findFirst
      .mockResolvedValueOnce(version())
      .mockResolvedValueOnce(null);
    f.prisma.work_schedule_versions.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      publishSchedule(f.deps, actor, 'sv', { intent_id: uuid(2) } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.STATE.INVALID' });
  });
});
