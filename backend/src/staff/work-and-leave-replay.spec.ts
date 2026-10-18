import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import * as D from './dto/work-and-leave.dto';
import {
  ADMIN,
  S1,
  U1,
  UX,
  actor,
  createWorld,
  intent,
  refused,
  uniqueError,
  type World,
} from '../../test/support/work-and-leave-memory-db';

/**
 * A concurrent retry of the same intent can lose on ANY constraint, not only
 * the intent one: the version or period unique is declared first on several
 * tables, and a compare-and-swap reads the twin's commit as a stale base. In
 * every case the retry gets what the twin committed (round-8, findings 1-2).
 * The twin is simulated by committing it from inside the losing transaction.
 */
const versionClash = () => uniqueError(['tenant_id', 'staff_id', 'version']);
const stale = (code: string) => new D.WorkLeaveException(code, 409, 'stale');

function loseToTwin(w: World, twin: () => Promise<unknown>, error: unknown) {
  jest
    .spyOn(w.prisma as never, '$transaction')
    .mockImplementationOnce((async () => {
      await twin();
      throw error;
    }) as never);
}

const shifts = [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }];

describe('replay of a lost same-intent race', () => {
  afterEach(() => jest.restoreAllMocks());

  it('employment terms: a version-constraint loss and a stale-base loss both return the twin', async () => {
    for (const error of [versionClash(), stale(WL_CODES.TERMS_STALE_BASE)]) {
      const w = createWorld();
      const dto: D.TermVersionDto = {
        expected_version: 0,
        effective_from: '2026-01-01',
        reason: 'Hire',
        intent_id: intent(),
      };
      loseToTwin(
        w,
        () => w.helper.createTermVersion(actor(ADMIN), S1, dto),
        error,
      );

      await expect(
        w.helper.createTermVersion(actor(ADMIN), S1, dto),
      ).resolves.toMatchObject({ replayed: true, version: 1 });
      expect(w.rows('employment_term_versions')).toHaveLength(1);
    }
  });

  it('employment terms: a changed retry that lost the race is a conflict, not a replay', async () => {
    const w = createWorld();
    const dto: D.TermVersionDto = {
      expected_version: 0,
      effective_from: '2026-01-01',
      reason: 'Hire',
      intent_id: intent(),
    };
    loseToTwin(
      w,
      () => w.helper.createTermVersion(actor(ADMIN), S1, dto),
      versionClash(),
    );

    await refused(
      () =>
        w.helper.createTermVersion(actor(ADMIN), S1, {
          ...dto,
          reason: 'Different',
        }),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
  });

  it('criteria publish: the twin wins on the version constraint or the stale base', async () => {
    for (const error of [
      uniqueError(['tenant_id', 'organization_id', 'version']),
      stale(WL_CODES.CRITERIA_STALE_BASE),
    ]) {
      const w = createWorld();
      const dto: D.CriteriaDto = {
        organization_id: 'a1a1a1a1-0000-0000-0000-000000000001',
        expected_version: 0,
        effective_from: '2026-01-01',
        criteria: [{ code: 'PUNCTUALITY', label: 'Punctuality', weight: 100 }],
        permitted_sources: ['OBSERVATION_NOTES'],
        intent_id: intent(),
      } as D.CriteriaDto;
      loseToTwin(w, () => w.helper.publishCriteria(actor(ADMIN), dto), error);

      await expect(
        w.helper.publishCriteria(actor(ADMIN), dto),
      ).resolves.toMatchObject({ version: 1, replayed: true });
      expect(w.rows('performance_criteria_versions')).toHaveLength(1);
    }
  });

  it('notice acknowledgement: the twin wins on a unique constraint', async () => {
    const w = createWorld();
    await w.helper.createTermVersion(actor(ADMIN), S1, {
      expected_version: 0,
      effective_from: '2026-01-01',
      reason: 'Hire',
      intent_id: intent(),
    });
    const dto = { kind: 'NOTICE' as const, intent_id: intent() };
    loseToTwin(
      w,
      () => w.helper.acknowledgeNotice(actor(U1), S1, 1, dto),
      uniqueError(['tenant_id', 'term_version_id', 'kind']),
    );

    await expect(
      w.helper.acknowledgeNotice(actor(U1), S1, 1, dto),
    ).resolves.toMatchObject({ kind: 'NOTICE', replayed: true });
    expect(w.rows('employment_notice_acknowledgements')).toHaveLength(1);
  });

  it('schedule publish: an overlap or stale refusal caused by the twin returns the twin', async () => {
    const w = createWorld();
    const row = await w.helper.draftSchedule(actor(ADMIN), {
      staff_id: S1,
      expected_version: 0,
      effective_from: '2026-03-02',
      shifts,
      intent_id: intent(),
    });
    const dto = { notice_ref: 'NOTICE-1', intent_id: intent() };
    loseToTwin(
      w,
      () => w.helper.publishSchedule(actor(ADMIN), row.id, dto),
      stale(WL_CODES.SCHEDULE_OVERLAP),
    );

    await expect(
      w.helper.publishSchedule(actor(ADMIN), row.id, dto),
    ).resolves.toMatchObject({ id: row.id, replayed: true });
  });

  it('a refusal that no twin explains stays the refusal', async () => {
    const w = createWorld();
    jest
      .spyOn(w.prisma as never, '$transaction')
      .mockRejectedValueOnce(stale(WL_CODES.TERMS_STALE_BASE) as never);

    await refused(
      () =>
        w.helper.createTermVersion(actor(ADMIN), S1, {
          expected_version: 0,
          effective_from: '2026-01-01',
          reason: 'Hire',
          intent_id: intent(),
        }),
      409,
      WL_CODES.TERMS_STALE_BASE,
    );
  });
});

describe('self is either identity column of the staff row', () => {
  afterEach(() => jest.restoreAllMocks());

  it('a caller named only by profile_id reads their own terms and cannot change them', async () => {
    const w = createWorld();
    await w.helper.createTermVersion(actor(ADMIN), S1, {
      expected_version: 0,
      effective_from: '2026-01-01',
      reason: 'Hire',
      intent_id: intent(),
    });
    const row = w.rows('staff').find((r) => r.id === S1);
    if (!row) throw new Error('seed row missing');
    row.profile_id = UX;

    await expect(
      w.helper.listTermVersions(actor(UX), S1, {}),
    ).resolves.toMatchObject({ data: [{ version: 1 }] });
    row.profile_id = ADMIN;
    await refused(
      () =>
        w.helper.createTermVersion(actor(ADMIN), S1, {
          expected_version: 1,
          effective_from: '2026-06-01',
          reason: 'Own raise',
          intent_id: intent(),
        }),
      403,
      WL_CODES.TERMS_SELF_CHANGE,
    );
  });
});
