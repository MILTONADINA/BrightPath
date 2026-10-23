import * as D from './dto/work-and-leave.dto';
import {
  ADMIN,
  ADMIN_X,
  O1,
  O2,
  S1,
  SX,
  U1,
  actor,
  createWorld,
  intent,
  refused,
  uniqueError,
  type World,
} from '../../test/support/work-and-leave-memory-db';

/**
 * Consistent with ADR-006 SCHOOL-SCOPE-AC-008 (which has no transfer clause),
 * across a staff transfer: an intent that school A
 * committed is answered at school B exactly like a missing record (404), for
 * an identical and for a changed body alike, so the other school's row and the
 * existence of its intent never leak. Paginated reads, schedule publish/close
 * and the notice acknowledgement keep the leaf predicate too. Cross-leaf
 * visibility is an owner decision that is NOT granted.
 */
const move = (w: World, staffId: string, to: string) => {
  const staff = w.rows('staff').find((r) => r.id === staffId);
  if (!staff) throw new Error('seeded staff row missing');
  staff.organization_id = to;
};

const shifts = [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }];

const hire = (w: World, who = ADMIN, from = '2026-01-01') =>
  w.helper.createTermVersion(actor(who), S1, {
    expected_version: 0,
    effective_from: from,
    reason: 'Hire',
    intent_id: intent(),
  });

describe('an intent replayed at school B after a transfer is a 404, not A’s row', () => {
  it('term version: identical and changed bodies are both 404', async () => {
    const w = createWorld();
    const dto = {
      expected_version: 0,
      effective_from: '2026-01-01',
      reason: 'Hire',
      intent_id: intent(),
    };
    await w.helper.createTermVersion(actor(ADMIN), S1, dto);
    move(w, S1, O2);

    await refused(
      () => w.helper.createTermVersion(actor(ADMIN_X), S1, dto),
      404,
    );
    await refused(
      () =>
        w.helper.createTermVersion(actor(ADMIN_X), S1, {
          ...dto,
          reason: 'Different',
        }),
      404,
    );
  });

  it('schedule draft: identical and changed bodies are both 404', async () => {
    const w = createWorld();
    const dto = {
      staff_id: S1,
      expected_version: 0,
      effective_from: '2026-03-02',
      shifts,
      intent_id: intent(),
    };
    await w.helper.draftSchedule(actor(ADMIN), dto);
    move(w, S1, O2);

    await refused(() => w.helper.draftSchedule(actor(ADMIN_X), dto), 404);
    await refused(
      () =>
        w.helper.draftSchedule(actor(ADMIN_X), {
          ...dto,
          effective_from: '2026-04-06',
        }),
      404,
    );
  });

  it('schedule publish: an intent A published cannot be replayed on a draft of B', async () => {
    const w = createWorld();
    const a = await w.helper.draftSchedule(actor(ADMIN), {
      staff_id: S1,
      expected_version: 0,
      effective_from: '2026-03-02',
      shifts,
      intent_id: intent(),
    });
    const b = await w.helper.draftSchedule(actor(ADMIN_X), {
      staff_id: SX,
      expected_version: 0,
      effective_from: '2026-03-02',
      shifts,
      intent_id: intent(),
    });
    const publish = { notice_ref: 'NOTICE-1', intent_id: intent() };
    await w.helper.publishSchedule(actor(ADMIN), a.id, publish);

    await refused(
      () => w.helper.publishSchedule(actor(ADMIN_X), b.id, publish),
      404,
    );
  });

  it('notice acknowledgement: identical and changed bodies are both 404', async () => {
    const w = createWorld();
    await hire(w);
    const dto = { kind: 'NOTICE' as const, intent_id: intent() };
    await w.helper.acknowledgeNotice(actor(U1), S1, 1, dto);
    move(w, S1, O2);

    await refused(() => w.helper.acknowledgeNotice(actor(U1), S1, 1, dto), 404);
    await refused(
      () =>
        w.helper.acknowledgeNotice(actor(U1), S1, 1, {
          ...dto,
          kind: 'ACCEPTANCE',
        }),
      404,
    );
  });
});

describe('reads and writes at school B keep the leaf predicate', () => {
  it('the paginated after_version term read never returns A’s versions', async () => {
    const w = createWorld();
    await hire(w);
    await w.helper.createTermVersion(actor(ADMIN), S1, {
      expected_version: 1,
      effective_from: '2026-02-01',
      reason: 'Raise',
      intent_id: intent(),
    });
    move(w, S1, O2);
    await hire(w, ADMIN_X, '2026-06-01');

    const page = await w.helper.listTermVersions(actor(ADMIN_X), S1, {
      after_version: 3,
    });

    expect(page.data.map((r) => [r.version])).toEqual([[1]]);
    expect(page.next_after_version).toBeNull();
  });

  it('a notice acknowledgement at B binds B’s version 1, not A’s', async () => {
    const w = createWorld();
    await hire(w);
    move(w, S1, O2);
    await hire(w, ADMIN_X, '2026-06-01');
    const mine = w
      .rows('employment_term_versions')
      .find((r) => r.organization_id === O2);

    await w.helper.acknowledgeNotice(actor(U1), S1, 1, {
      kind: 'NOTICE',
      intent_id: intent(),
    });

    expect(w.rows('employment_notice_acknowledgements')).toEqual([
      expect.objectContaining({
        organization_id: O2,
        term_version_id: mine?.id,
      }),
    ]);
  });

  it('publishing B’s schedule never closes or touches A’s published schedule', async () => {
    const w = createWorld();
    const a = await w.helper.draftSchedule(actor(ADMIN), {
      staff_id: S1,
      expected_version: 0,
      effective_from: '2026-03-02',
      shifts,
      intent_id: intent(),
    });
    await w.helper.publishSchedule(actor(ADMIN), a.id, {
      notice_ref: 'NOTICE-A',
      intent_id: intent(),
    });
    move(w, S1, O2);
    const b = await w.helper.draftSchedule(actor(ADMIN_X), {
      staff_id: S1,
      expected_version: 0,
      effective_from: '2026-09-07',
      shifts,
      intent_id: intent(),
    });

    await w.helper.publishSchedule(actor(ADMIN_X), b.id, {
      notice_ref: 'NOTICE-B',
      intent_id: intent(),
    });

    const rows = w.rows('work_schedule_versions');
    expect(rows.find((r) => r.organization_id === O1)).toMatchObject({
      status: 'PUBLISHED',
      effective_to: null,
    });
    expect(rows.find((r) => r.organization_id === O2)).toMatchObject({
      status: 'PUBLISHED',
      version: 1,
    });
  });
});

describe('a lost criteria-publish race resolving to another school’s row', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is a 404, not a 409', async () => {
    const w = createWorld();
    const dto = {
      organization_id: O1,
      expected_version: 0,
      effective_from: '2026-01-01',
      criteria: [{ code: 'PUNCTUALITY', label: 'Punctuality', weight: 100 }],
      permitted_sources: ['OBSERVATION_NOTES'],
      intent_id: intent(),
    } as D.CriteriaDto;
    await w.helper.publishCriteria(actor(ADMIN), dto);
    // School B reuses the intent and loses the race after the in-transaction
    // lookup, so only the post-conflict replay lookup sees school A's row.
    jest
      .spyOn(w.prisma as never, '$transaction')
      .mockImplementationOnce((async () => {
        throw uniqueError(['tenant_id', 'organization_id', 'version']);
      }) as never);

    await refused(
      () =>
        w.helper.publishCriteria(actor(ADMIN_X), {
          ...dto,
          organization_id: O2,
        } as D.CriteriaDto),
      404,
    );
  });
});

describe('schedule publish across a transfer', () => {
  const draftOf = (w: World) =>
    w.helper.draftSchedule(actor(ADMIN), {
      staff_id: S1,
      expected_version: 0,
      effective_from: '2026-03-02',
      shifts,
      intent_id: intent(),
    });

  it('answers a lost-response retry with what committed, even after the employee moved', async () => {
    const w = createWorld();
    const row = await draftOf(w);
    const publish = { notice_ref: 'NOTICE-1', intent_id: intent() };
    await w.helper.publishSchedule(actor(ADMIN), row.id, publish);
    move(w, S1, O2);

    await expect(
      w.helper.publishSchedule(actor(ADMIN), row.id, publish),
    ).resolves.toMatchObject({ id: row.id, replayed: true });
  });

  it('refuses to publish when the employee moves between the draft read and the write', async () => {
    const w = createWorld();
    const row = await draftOf(w);
    const real = w.prisma.$transaction.bind(w.prisma);
    jest
      .spyOn(w.prisma as never, '$transaction')
      .mockImplementationOnce(((fn: never) => {
        move(w, S1, O2);
        return real(fn);
      }) as never);

    await refused(
      () =>
        w.helper.publishSchedule(actor(ADMIN), row.id, {
          notice_ref: 'NOTICE-1',
          intent_id: intent(),
        }),
      404,
    );
    expect(w.rows('work_schedule_versions')[0]).toMatchObject({
      status: 'DRAFT',
    });
  });
});
