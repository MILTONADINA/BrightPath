import { changeTerms, listTerms } from './work-leave-terms.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

const body = (over: Record<string, unknown> = {}) => ({
  intent_id: uuid(1),
  employment_id: uuid(2),
  expected_version: 3,
  effective_from: '2026-05-01',
  schedule_ref: 'SCHED-B',
  reason: 'Timetable change',
  notice_requirement: 'NOTICE' as const,
  ...over,
});

describe('FR-001 employment terms are effective-dated versions under CAS', () => {
  function setup(latestVersion: number) {
    const f = fakeDeps();
    f.prisma.employment_relationships.findFirst.mockResolvedValue({
      id: uuid(2),
      starts_on: new Date('2026-01-01'),
      ends_on: null,
    });
    f.prisma.employment_term_versions.findFirst.mockImplementation(
      async (args: { where: { intent_id?: string } }) =>
        args.where.intent_id
          ? null
          : {
              id: uuid(9),
              version: latestVersion,
              effective_from: new Date('2026-02-01'),
            },
    );
    return f;
  }

  it('rejects a stale base with both versions and writes nothing', async () => {
    const f = setup(4);
    await expect(
      changeTerms(f.deps, actor, STAFF_ID, body()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    expect(f.prisma.employment_term_versions.create).not.toHaveBeenCalled();
  });

  it('appends version n+1 linked to the prior version, the actor, reason and notice requirement', async () => {
    const f = setup(3);
    const out = await changeTerms(f.deps, actor, STAFF_ID, body());
    const data = f.prisma.employment_term_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      version: 4,
      prior_version_id: uuid(9),
      authorized_by: actor.actorUserId,
      reason: 'Timetable change',
      notice_requirement: 'NOTICE',
      organization_id: ORG,
    });
    expect(out.version).toBe(4);
    expect(auditedTypes(f.audit)).toContain('employment.terms.versioned');
    expect(f.prisma.employment_term_versions.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an effective date that does not follow the latest version (conflicting effective terms)', async () => {
    const f = setup(3);
    await expect(
      changeTerms(
        f.deps,
        actor,
        STAFF_ID,
        body({ effective_from: '2026-01-15' }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECTIVE.OVERLAP' });
    expect(
      auditedTypes(f.audit).some((t) =>
        t.includes('conflicting_effective_terms'),
      ),
    ).toBe(true);
  });

  it('keeps prior versions readable as bounded history', async () => {
    const f = fakeDeps();
    f.prisma.employment_term_versions.findMany.mockResolvedValue([]);
    await listTerms(f.deps, actor, STAFF_ID, { limit: 500 });
    expect(
      f.prisma.employment_term_versions.findMany.mock.calls[0][0].take,
    ).toBe(100);
  });
});
