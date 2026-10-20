import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import * as policy from '../common/graph-work-and-leave-policy-helper';
import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import * as D from './dto/work-and-leave.dto';
import {
  ADMIN,
  ADMIN_X,
  HOD,
  HOD2,
  O1,
  O2,
  HQ,
  HRU,
  S1,
  S2,
  S3,
  S4,
  SX,
  T,
  U1,
  U2,
  actor,
  createWorld,
  frozenCohort,
  intent,
  refused,
  uniqueError,
  type World,
} from '../../test/support/work-and-leave-memory-db';

/**
 * WorkAndLeaveHelper: the persistence of terms, schedules, manual time,
 * capture settings, timesheets, assessments and payroll time input. The
 * acceptance suite proves the stories; these cases pin the helper's own
 * contract: replay by intent, conflicts, lost races, scope and not-found.
 */
const shifts = [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }];

const term = (extra: Partial<D.TermVersionDto> = {}): D.TermVersionDto => ({
  expected_version: 0,
  effective_from: '2026-01-01',
  reason: 'Hire',
  intent_id: intent(),
  ...extra,
});

const draft = (
  extra: Partial<D.ScheduleDraftDto> = {},
): D.ScheduleDraftDto => ({
  staff_id: S1,
  expected_version: 0,
  effective_from: '2026-03-02',
  shifts,
  intent_id: intent(),
  ...extra,
});

/** The next write fails the way the database reports a duplicate intent. */
function duplicateIntentOnce(w: World) {
  jest
    .spyOn(w.prisma as never, '$transaction')
    .mockRejectedValueOnce(uniqueError(['tenant_id', 'intent_id']));
}

const sqlstate = (originalCode: string) =>
  Object.assign(new Error('db'), {
    code: 'P2039',
    meta: { driverAdapterError: { cause: { originalCode } } },
  });

/** Answer one table operation (inside a transaction or not) instead of the double. */
function answer(
  w: World,
  table: string,
  op: string,
  value: unknown,
  inTxn = true,
) {
  w.db.intercept = (call) =>
    call.table === table && call.op === op && call.inTxn === inTxn
      ? value
      : undefined;
}

describe('WorkAndLeaveHelper', () => {
  afterEach(() => jest.restoreAllMocks());

  describe('replay by intent', () => {
    it('the single-flight guard re-throws a lost race that is not the same intent, or whose winner is gone', async () => {
      const w = createWorld();
      const helper = w.helper.kernel;
      const other = new Error('connection reset');
      const sameIntent = uniqueError(['tenant_id', 'intent_id']);

      await expect(
        helper.withReplay(
          () => Promise.reject(other),
          () => Promise.resolve('winner'),
        ),
      ).rejects.toBe(other);
      await expect(
        helper.withReplay(
          () => Promise.reject(sameIntent),
          () => Promise.resolve(null),
        ),
      ).rejects.toBe(sameIntent);
      await expect(
        helper.withReplay(
          () => Promise.reject(sameIntent),
          () => Promise.resolve('winner'),
        ),
      ).resolves.toBe('winner');
    });
  });

  describe('a concurrent same-intent retry that loses on another constraint', () => {
    const lookupWinner = () => Promise.resolve('winner');

    it.each([
      ['the version unique', uniqueError(['tenant_id', 'staff_id', 'version'])],
      [
        'the period unique',
        uniqueError(['tenant_id', 'cohort_id', 'staff_id']),
      ],
      ['a raw 23505', sqlstate('23505')],
      ['an exclusion violation', sqlstate('23P01')],
      [
        'a stale compare-and-swap',
        new D.WorkLeaveException(WL_CODES.TERMS_STALE_BASE, 409, 'stale'),
      ],
    ])('gets the committed result when it lost on %s', async (_name, error) => {
      const w = createWorld();

      await expect(
        w.helper.kernel.withReplay(() => Promise.reject(error), lookupWinner),
      ).resolves.toBe('winner');
    });

    it('keeps its refusal when no twin committed, and never looks up for a non-409 refusal', async () => {
      const w = createWorld();
      const stale = new D.WorkLeaveException(
        WL_CODES.TERMS_STALE_BASE,
        409,
        's',
      );
      const forbidden = new D.WorkLeaveException(
        WL_CODES.TERMS_SELF_CHANGE,
        403,
        'f',
      );
      const lookup = jest.fn(() => Promise.resolve('winner'));

      await expect(
        w.helper.kernel.withReplay(
          () => Promise.reject(stale),
          () => Promise.resolve(null),
        ),
      ).rejects.toBe(stale);
      await expect(
        w.helper.kernel.withReplay(() => Promise.reject(forbidden), lookup),
      ).rejects.toBe(forbidden);
      expect(lookup).not.toHaveBeenCalled();
    });
  });

  describe('employment terms', () => {
    it('nobody changes their own terms: compensation included, a second principal does it', async () => {
      const w = createWorld();

      await refused(
        () =>
          w.helper.createTermVersion(
            actor(HRU),
            S4,
            term({ compensation_ref: 'COMP-SELF' }),
          ),
        403,
        WL_CODES.TERMS_SELF_CHANGE,
      );
      expect(w.rows('employment_term_versions')).toEqual([]);
      // outsiders are still told "not found" first, never "forbidden"
      await refused(
        () => w.helper.createTermVersion(actor(ADMIN_X), S4, term()),
        404,
      );
      await expect(
        w.helper.createTermVersion(actor(ADMIN), S4, term()),
      ).resolves.toMatchObject({ staff_id: S4, version: 1 });
    });

    it('replays the committed version for the same intent and refuses a changed payload', async () => {
      const w = createWorld();
      const dto = term();
      const first = await w.helper.createTermVersion(actor(ADMIN), S1, dto);

      const again = await w.helper.createTermVersion(actor(ADMIN), S1, dto);
      expect(again).toMatchObject({ id: first.id, replayed: true });
      await refused(
        () =>
          w.helper.createTermVersion(actor(ADMIN), S1, {
            ...dto,
            reason: 'Changed',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      expect(w.rows('employment_term_versions')).toHaveLength(1);
    });

    it('returns what the winner committed when a concurrent request took the same intent', async () => {
      const w = createWorld();
      const dto = term();
      const first = await w.helper.createTermVersion(actor(ADMIN), S1, dto);
      duplicateIntentOnce(w);

      await expect(
        w.helper.createTermVersion(actor(ADMIN), S1, dto),
      ).resolves.toMatchObject({ id: first.id, replayed: true });
      duplicateIntentOnce(w);
      await refused(
        () =>
          w.helper.createTermVersion(actor(ADMIN), S1, {
            ...dto,
            reason: 'Changed under the race',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('reports a lost race on the version as a stale base, and an unknown duplicate as a conflict', async () => {
      const w = createWorld();
      const results = await Promise.allSettled([
        w.helper.createTermVersion(actor(ADMIN), S1, term()),
        w.helper.createTermVersion(actor(ADMIN), S1, term()),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const loser = results.find(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult;
      expect(loser.reason.code).toBe(WL_CODES.TERMS_STALE_BASE);
      // a duplicate intent whose winner vanished cannot be replayed
      duplicateIntentOnce(w);
      await refused(
        () => w.helper.createTermVersion(actor(ADMIN), S1, term()),
        409,
        WL_CODES.TERMS_STALE_BASE,
      );
    });

    it('loses the compare-and-swap when the prior version closes or is corrected under it', async () => {
      const w = createWorld();
      await w.helper.createTermVersion(actor(ADMIN), S1, term());

      answer(w, 'employment_term_versions', 'updateMany', { count: 0 });
      await refused(
        () =>
          w.helper.createTermVersion(
            actor(ADMIN),
            S1,
            term({ expected_version: 1, effective_from: '2026-06-01' }),
          ),
        409,
        WL_CODES.TERMS_STALE_BASE,
      );
      await refused(
        () =>
          w.helper.createTermVersion(
            actor(ADMIN),
            S1,
            term({
              expected_version: 1,
              corrects_version: 1,
              effective_from: '2026-01-01',
            }),
          ),
        409,
        WL_CODES.TERMS_ALREADY_CORRECTED,
      );
      expect(w.rows('employment_term_versions')).toHaveLength(1);
    });

    it('maps a database exclusion on overlapping ranges to an overlap and emits the signal', async () => {
      const w = createWorld();
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      jest
        .spyOn(w.prisma as never, '$transaction')
        .mockRejectedValueOnce(sqlstate('23P01'));

      await refused(
        () => w.helper.createTermVersion(actor(ADMIN), S1, term()),
        409,
        WL_CODES.TERMS_OVERLAP,
      );
      expect(
        warn.mock.calls.some((c) =>
          String(c[0]).includes('conflicting_effective_terms'),
        ),
      ).toBe(true);
    });

    it('answers an unknown employee and a manager of another school with not found', async () => {
      const w = createWorld();

      await refused(
        () => w.helper.createTermVersion(actor(ADMIN), randomUUID(), term()),
        404,
        WL_CODES.NOT_FOUND,
      );
      await refused(
        () => w.helper.createTermVersion(actor(ADMIN_X), S1, term()),
        404,
        WL_CODES.NOT_FOUND,
      );
      // line management is not HR
      await refused(
        () => w.helper.createTermVersion(actor(HOD), S1, term()),
        404,
        WL_CODES.NOT_FOUND,
      );
    });

    it('pages the history newest first with a cursor and a bounded page size', async () => {
      const w = createWorld();
      await w.helper.createTermVersion(actor(ADMIN), S1, term());
      await w.helper.createTermVersion(
        actor(ADMIN),
        S1,
        term({ expected_version: 1, effective_from: '2026-03-01' }),
      );
      await w.helper.createTermVersion(
        actor(ADMIN),
        S1,
        term({ expected_version: 2, effective_from: '2026-06-01' }),
      );

      const first = await w.helper.listTermVersions(actor(U1), S1, {
        limit: 2,
      } as never);
      const second = await w.helper.listTermVersions(actor(ADMIN), S1, {
        limit: 2,
        after_version: first.next_after_version!,
      } as never);
      const tiny = await w.helper.listTermVersions(actor(U1), S1, {
        limit: 0,
      } as never);
      const huge = await w.helper.listTermVersions(actor(U1), S1, {
        limit: 5000,
      } as never);
      const dflt = await w.helper.listTermVersions(actor(U1), S1, {} as never);

      expect(first.data.map((v) => v.version)).toEqual([3, 2]);
      expect(first.next_after_version).toBe(2);
      expect(second.data.map((v) => v.version)).toEqual([1]);
      expect(second.next_after_version).toBeNull();
      expect(tiny.data).toHaveLength(1);
      expect(huge.data).toHaveLength(3);
      expect(dflt.data).toHaveLength(3);
    });

    it('lets the employee and HR of the leaf read the history; a peer and another leaf see not found', async () => {
      const w = createWorld();
      await w.helper.createTermVersion(actor(ADMIN), S1, term());

      await expect(
        w.helper.listTermVersions(actor(HQ), S1, {} as never),
      ).resolves.toMatchObject({ data: [expect.anything()] });
      for (const who of [U2, ADMIN_X, HOD]) {
        await refused(
          () => w.helper.listTermVersions(actor(who), S1, {} as never),
          404,
        );
      }
      await refused(
        () =>
          w.helper.listTermVersions(actor(ADMIN), randomUUID(), {} as never),
        404,
      );
    });
  });

  describe('notice and acceptance', () => {
    it('replays the same intent, refuses a changed payload, and binds each kind to a version once', async () => {
      const w = createWorld();
      await w.helper.createTermVersion(actor(ADMIN), S1, term());
      const dto = { kind: 'NOTICE' as const, intent_id: intent() };

      const first = await w.helper.acknowledgeNotice(actor(U1), S1, 1, dto);
      await expect(
        w.helper.acknowledgeNotice(actor(U1), S1, 1, dto),
      ).resolves.toEqual({
        id: first.id,
        term_version_id: first.term_version_id,
        kind: 'NOTICE',
        replayed: true,
      });
      await refused(
        () =>
          w.helper.acknowledgeNotice(actor(U1), S1, 1, {
            ...dto,
            kind: 'ACCEPTANCE',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      await refused(
        () =>
          w.helper.acknowledgeNotice(actor(U1), S1, 1, {
            kind: 'NOTICE',
            intent_id: intent(),
          }),
        409,
        WL_CODES.NOTICE_ALREADY_BOUND,
      );
      await w.helper.acknowledgeNotice(actor(U1), S1, 1, {
        kind: 'ACCEPTANCE',
        intent_id: intent(),
      });
    });

    it('records an acknowledgement HR makes on behalf of the employee, and refuses an unknown version', async () => {
      const w = createWorld();
      await w.helper.createTermVersion(actor(ADMIN), S1, term());

      await w.helper.acknowledgeNotice(actor(ADMIN), S1, 1, {
        kind: 'NOTICE',
        intent_id: intent(),
      });

      expect(w.rows('employment_notice_acknowledgements')[0]).toMatchObject({
        on_behalf: true,
        acknowledged_by: ADMIN,
      });
      await refused(
        () =>
          w.helper.acknowledgeNotice(actor(U1), S1, 9, {
            kind: 'NOTICE',
            intent_id: intent(),
          }),
        404,
        WL_CODES.TERMS_NOT_FOUND,
      );
      await refused(
        () =>
          w.helper.acknowledgeNotice(actor(U2), S1, 1, {
            kind: 'NOTICE',
            intent_id: intent(),
          }),
        404,
      );
    });
  });

  describe('schedules', () => {
    it('replays a draft for the same intent, refuses a changed payload and returns the winner of a race', async () => {
      const w = createWorld();
      const dto = draft();
      const first = await w.helper.draftSchedule(actor(ADMIN), dto);

      await expect(
        w.helper.draftSchedule(actor(ADMIN), dto),
      ).resolves.toMatchObject({ id: first.id, replayed: true });
      await refused(
        () =>
          w.helper.draftSchedule(actor(ADMIN), {
            ...dto,
            effective_from: '2026-04-06',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      duplicateIntentOnce(w);
      await expect(
        w.helper.draftSchedule(actor(ADMIN), dto),
      ).resolves.toMatchObject({ id: first.id, replayed: true });
      duplicateIntentOnce(w);
      await refused(
        () =>
          w.helper.draftSchedule(actor(ADMIN), {
            ...dto,
            effective_from: '2026-04-06',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('reports a lost draft race as a stale base', async () => {
      const w = createWorld();
      const results = await Promise.allSettled([
        w.helper.draftSchedule(actor(ADMIN), draft()),
        w.helper.draftSchedule(actor(HOD), draft()),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const loser = results.find(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult;
      expect(loser.reason.code).toBe(WL_CODES.SCHEDULE_STALE_BASE);
    });

    it('refuses an invalid shift and a manager of another school', async () => {
      const w = createWorld();

      await refused(
        () =>
          w.helper.draftSchedule(
            actor(ADMIN),
            draft({
              shifts: [{ weekday: 1, starts_at: '16:00', ends_at: '08:00' }],
            }),
          ),
        422,
        WL_CODES.SCHEDULE_SHIFT_INVALID,
      );
      await refused(() => w.helper.draftSchedule(actor(ADMIN_X), draft()), 404);
      await refused(
        () => w.helper.draftSchedule(actor(ADMIN), draft({ staff_id: SX })),
        404,
      );
    });

    it('publishes once; a retry is recognised by its publish intent, never guessed from the notice', async () => {
      const w = createWorld();
      const row = await w.helper.draftSchedule(actor(ADMIN), draft());
      const dto = { notice_ref: ' NOTICE-1 ', intent_id: intent() };

      const published = await w.helper.publishSchedule(
        actor(ADMIN),
        row.id,
        dto,
      );
      const again = await w.helper.publishSchedule(actor(ADMIN), row.id, dto);

      expect(published).toMatchObject({ status: 'PUBLISHED' });
      expect(again).toMatchObject({ id: row.id, replayed: true });
      expect(w.rows('work_schedule_versions')[0]).toMatchObject({
        publish_intent_id: dto.intent_id,
      });
      expect(
        w
          .rows('audit_logs')
          .filter((a) => a.action === 'employment.schedule.published'),
      ).toHaveLength(1);
      // the same intent with a changed notice is a conflict, not a silent replay
      await refused(
        () =>
          w.helper.publishSchedule(actor(ADMIN), row.id, {
            ...dto,
            notice_ref: 'NOTICE-2',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      // a NEW intent, even with the very same notice and publisher, is not a replay
      await refused(
        () =>
          w.helper.publishSchedule(actor(ADMIN), row.id, {
            notice_ref: 'NOTICE-1',
            intent_id: intent(),
          }),
        409,
        WL_CODES.SCHEDULE_NOT_DRAFT,
      );
      // and an intent that already published one schedule cannot publish another
      const other = await w.helper.draftSchedule(
        actor(ADMIN),
        draft({ staff_id: S2 }),
      );
      await refused(
        () => w.helper.publishSchedule(actor(ADMIN), other.id, dto),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('answers the loser of two concurrent publishes of one intent with the winner commit', async () => {
      const w = createWorld();
      const row = await w.helper.draftSchedule(actor(ADMIN), draft());
      const dto = { notice_ref: 'N-RACE', intent_id: intent() };

      const [a, b] = await Promise.all([
        w.helper.publishSchedule(actor(ADMIN), row.id, dto),
        w.helper.publishSchedule(actor(ADMIN), row.id, dto),
      ]);

      expect([a, b].filter((r) => 'replayed' in r)).toHaveLength(1);
      expect(
        w
          .rows('audit_logs')
          .filter((x) => x.action === 'employment.schedule.published'),
      ).toHaveLength(1);
    });

    it('answers a draft of a school the employee has since left with not found', async () => {
      const w = createWorld();
      const row = await w.helper.draftSchedule(actor(ADMIN), draft());
      const moved = w.rows('staff').find((s) => s.id === S1);
      if (!moved) throw new Error('seed staff missing');
      moved.organization_id = O2;

      await refused(
        () =>
          w.helper.publishSchedule(actor(ADMIN), row.id, {
            notice_ref: 'N',
            intent_id: intent(),
          }),
        404,
        WL_CODES.NOT_FOUND,
      );
      expect(w.rows('work_schedule_versions')[0]).toMatchObject({
        status: 'DRAFT',
      });
    });

    it('answers an unknown schedule and a manager of another school with not found', async () => {
      const w = createWorld();
      const row = await w.helper.draftSchedule(actor(ADMIN), draft());
      const dto = { notice_ref: 'N', intent_id: intent() };

      await refused(
        () => w.helper.publishSchedule(actor(ADMIN), randomUUID(), dto),
        404,
        WL_CODES.NOT_FOUND,
      );
      await refused(
        () => w.helper.publishSchedule(actor(ADMIN_X), row.id, dto),
        404,
        WL_CODES.NOT_FOUND,
      );
    });

    it('loses the swap when the schedule in force or the draft changes under the publisher', async () => {
      const w = createWorld();
      const first = await w.helper.draftSchedule(actor(ADMIN), draft());
      await w.helper.publishSchedule(actor(ADMIN), first.id, {
        notice_ref: 'N1',
        intent_id: intent(),
      });
      const second = await w.helper.draftSchedule(
        actor(ADMIN),
        draft({ expected_version: 1, effective_from: '2026-06-01' }),
      );

      answer(w, 'work_schedule_versions', 'updateMany', { count: 0 });
      await refused(
        () =>
          w.helper.publishSchedule(actor(ADMIN), second.id, {
            notice_ref: 'N2',
            intent_id: intent(),
          }),
        409,
        WL_CODES.SCHEDULE_OVERLAP,
      );
      // no prior schedule in force: only the draft swap can be lost
      const lone = await createWorld();
      const draftOnly = await lone.helper.draftSchedule(actor(ADMIN), draft());
      answer(lone, 'work_schedule_versions', 'updateMany', { count: 0 });
      await refused(
        () =>
          lone.helper.publishSchedule(actor(ADMIN), draftOnly.id, {
            notice_ref: 'N1',
            intent_id: intent(),
          }),
        409,
        WL_CODES.SCHEDULE_NOT_DRAFT,
      );
    });
  });

  describe('capture settings', () => {
    it('refuses an unknown channel, an unknown school and a manager of another school', async () => {
      const w = createWorld();
      const dto = { organization_id: O1, enabled: true };

      await refused(
        () => w.helper.putCapability(actor(ADMIN), 'RFID', dto),
        400,
        WL_CODES.CAPABILITY_CHANNEL_INVALID,
      );
      await refused(
        () =>
          w.helper.putCapability(actor(ADMIN), 'MANUAL', {
            ...dto,
            organization_id: randomUUID(),
          }),
        404,
      );
      await refused(
        () => w.helper.putCapability(actor(ADMIN_X), 'MANUAL', dto),
        404,
      );
      await refused(
        () => w.helper.putCapability(actor(HOD), 'MANUAL', dto),
        404,
      );
    });

    it('records no second change fact when a retry puts the setting the leaf already holds', async () => {
      const w = createWorld();
      const dto = { organization_id: O1, enabled: true };
      const changes = () =>
        w
          .rows('audit_logs')
          .filter((a) => a.action === 'capture.capability.changed');

      const first = await w.helper.putCapability(actor(ADMIN), 'MANUAL', dto);
      const retry = await w.helper.putCapability(actor(ADMIN), 'MANUAL', dto);

      expect(retry).toEqual(first);
      expect(changes()).toHaveLength(1);
      await w.helper.putCapability(actor(ADMIN), 'MANUAL', {
        ...dto,
        enabled: false,
      });
      expect(changes()).toHaveLength(2);
    });

    it('records the approval ids and the prior setting in the change fact', async () => {
      const w = createWorld();
      const approvals = {
        impact_assessment_id: 'dpia-2026-01',
        accessible_alternative_id: 'alt-manual-01',
      };

      await w.helper.putCapability(actor(ADMIN), 'MANUAL', {
        organization_id: O1,
        enabled: true,
        ...approvals,
      });
      await w.helper.putCapability(actor(ADMIN), 'MANUAL', {
        organization_id: O1,
        enabled: false,
      });

      const facts = w
        .rows('audit_logs')
        .filter((a) => a.action === 'capture.capability.changed');
      expect(facts.map((a) => a.changes)).toEqual([
        expect.objectContaining({
          enabled: true,
          ...approvals,
          previous: null,
        }),
        expect.objectContaining({
          enabled: false,
          previous: { enabled: true, ...approvals },
        }),
      ]);
    });

    it('stores one setting per leaf and channel, switching it on and off in place', async () => {
      const w = createWorld();

      await w.helper.putCapability(actor(ADMIN), 'MANUAL', {
        organization_id: O1,
        enabled: true,
      });
      const off = await w.helper.putCapability(actor(ADMIN), 'MANUAL', {
        organization_id: O1,
        enabled: false,
      });

      expect(off).toMatchObject({ channel: 'MANUAL', enabled: false });
      expect(w.rows('capture_capabilities')).toHaveLength(1);
      expect(
        w
          .rows('audit_logs')
          .filter((a) => a.action === 'capture.capability.changed'),
      ).toHaveLength(2);
      // a CHECK refusal at the database is an explicit approval-required answer
      jest
        .spyOn(w.prisma as never, '$transaction')
        .mockRejectedValueOnce(sqlstate('23514'));
      await refused(
        () =>
          w.helper.putCapability(actor(ADMIN), 'MANUAL', {
            organization_id: O1,
            enabled: true,
          }),
        422,
        WL_CODES.APPROVAL_REQUIRED,
      );
    });
  });

  describe('manual time entries', () => {
    const enable = (w: World) =>
      w.helper.putCapability(actor(ADMIN), 'MANUAL', {
        organization_id: O1,
        enabled: true,
      });
    const entry = (extra: Partial<D.ManualEntryDto> = {}): D.ManualEntryDto =>
      ({
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 300,
        intent_id: intent(),
        ...extra,
      }) as D.ManualEntryDto;

    it('is not admitted until the leaf enables the channel', async () => {
      const w = createWorld();

      await refused(
        () => w.helper.recordManualObservation(actor(U1), entry()),
        404,
      );
      expect(w.rows('time_observations')).toEqual([]);
    });

    it('records for the caller, or for an employee of the manager leaf, and refuses everyone else', async () => {
      const w = createWorld();
      await enable(w);

      await expect(
        w.helper.recordManualObservation(actor(U1), entry()),
      ).resolves.toMatchObject({ staff_id: S1, entered_by: U1 });
      await expect(
        w.helper.recordManualObservation(actor(HOD), entry({ staff_id: S2 })),
      ).resolves.toMatchObject({ staff_id: S2, entered_by: HOD });
      await refused(
        () =>
          w.helper.recordManualObservation(actor(U2), entry({ staff_id: S1 })),
        404,
      );
      await refused(
        () =>
          w.helper.recordManualObservation(
            actor(ADMIN_X),
            entry({ staff_id: S1 }),
          ),
        404,
      );
      // an administrator with no staff row has no time of their own to record
      await refused(
        () => w.helper.recordManualObservation(actor(ADMIN), entry()),
        404,
      );
    });

    it('replays the same intent, refuses a changed payload and returns the winner of a race', async () => {
      const w = createWorld();
      await enable(w);
      const dto = entry();
      const first = await w.helper.recordManualObservation(actor(U1), dto);

      await expect(
        w.helper.recordManualObservation(actor(U1), dto),
      ).resolves.toMatchObject({ id: first.id, replayed: true });
      await refused(
        () =>
          w.helper.recordManualObservation(actor(U1), {
            ...dto,
            uncertainty_seconds: 60,
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      duplicateIntentOnce(w);
      await expect(
        w.helper.recordManualObservation(actor(U1), dto),
      ).resolves.toMatchObject({ id: first.id, replayed: true });
      duplicateIntentOnce(w);
      await refused(
        () =>
          w.helper.recordManualObservation(actor(U1), {
            ...dto,
            uncertainty_seconds: 60,
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('locks the corrected observation with the leaf school in the predicate, not tenant and staff alone', async () => {
      const w = createWorld();
      await enable(w);
      const first = await w.helper.recordManualObservation(actor(U1), entry());
      const locks: Array<{ sql: string; values: unknown[] }> = [];
      const original = w.prisma.$transaction.bind(w.prisma);
      jest.spyOn(w.prisma as never, '$transaction').mockImplementationOnce(((
        cb: (tx: Record<string, unknown>) => unknown,
      ) =>
        original(((tx: Record<string, unknown>) => {
          const raw = tx.$queryRaw as (
            s: TemplateStringsArray,
            ...v: unknown[]
          ) => unknown;
          tx.$queryRaw = (s: TemplateStringsArray, ...v: unknown[]) => {
            locks.push({ sql: s.join('?'), values: v });
            return raw(s, ...v);
          };
          return cb(tx);
        }) as never)) as never);

      await w.helper.recordManualObservation(
        actor(U1),
        entry({ corrects_id: first.id, note: 'Lock' }),
      );

      expect(locks).toHaveLength(1);
      expect(locks[0].sql).toContain('organization_id = ');
      expect(locks[0].values).toContain(O1);
    });

    it('lets exactly one of two concurrent corrections (different intents) of one observation win', async () => {
      const w = createWorld();
      await enable(w);
      const first = await w.helper.recordManualObservation(actor(U1), entry());
      const settled = await Promise.allSettled([
        w.helper.recordManualObservation(
          actor(U1),
          entry({ corrects_id: first.id, note: 'A' }),
        ),
        w.helper.recordManualObservation(
          actor(U1),
          entry({ corrects_id: first.id, note: 'B' }),
        ),
      ]);
      expect(settled.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(
        w.rows('time_observations').filter((r) => r.corrects_id === first.id),
      ).toHaveLength(1);
    });

    it('corrects an existing observation once and refuses an unknown original', async () => {
      const w = createWorld();
      await enable(w);
      const first = await w.helper.recordManualObservation(actor(U1), entry());

      await expect(
        w.helper.recordManualObservation(
          actor(U1),
          entry({ corrects_id: first.id, note: 'Gate log' }),
        ),
      ).resolves.toMatchObject({ corrects_id: first.id });
      await refused(
        () =>
          w.helper.recordManualObservation(
            actor(U1),
            entry({ corrects_id: first.id }),
          ),
        409,
        WL_CODES.OBSERVATION_ALREADY_CORRECTED,
      );
      await refused(
        () =>
          w.helper.recordManualObservation(
            actor(U1),
            entry({ corrects_id: randomUUID() }),
          ),
        404,
      );
    });
  });

  describe('timesheets', () => {
    const period = (extra: Partial<D.TimesheetPrepareDto> = {}) => ({
      staff_id: S1,
      period_start: '2026-03-09',
      period_end: '2026-03-10',
      intent_id: intent(),
      ...extra,
    });
    const approve = (
      w: World,
      id: string,
      expected_version = 1,
      user = ADMIN,
    ) =>
      w.helper.decideTimesheet(actor(user), id, 'APPROVE', {
        expected_version,
        review: {},
        intent_id: intent(),
      } as D.TimesheetDecisionDto);

    it('replays the same intent with the latest version, and refuses a changed payload', async () => {
      const w = createWorld();
      const dto = period();
      const sheet = await w.helper.prepareTimesheet(actor(HOD), dto);

      await expect(
        w.helper.prepareTimesheet(actor(HOD), dto),
      ).resolves.toMatchObject({ id: sheet.id, version: 1, replayed: true });
      await refused(
        () =>
          w.helper.prepareTimesheet(actor(HOD), {
            ...dto,
            period_end: '2026-03-11',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('returns the committed timesheet when a concurrent retry of the same intent loses the race', async () => {
      const w = createWorld();
      const dto = period();
      const sheet = await w.helper.prepareTimesheet(actor(HOD), dto);

      duplicateIntentOnce(w);
      await expect(
        w.helper.prepareTimesheet(actor(HOD), dto),
      ).resolves.toMatchObject({ id: sheet.id, version: 1, replayed: true });
      duplicateIntentOnce(w);
      await refused(
        () =>
          w.helper.prepareTimesheet(actor(HOD), {
            ...dto,
            period_end: '2026-03-11',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );

      const decision = {
        expected_version: 1,
        review: {},
        intent_id: intent(),
      } as D.TimesheetDecisionDto;
      const approved = await w.helper.decideTimesheet(
        actor(ADMIN),
        sheet.id,
        'APPROVE',
        decision,
      );
      duplicateIntentOnce(w);
      await expect(
        w.helper.decideTimesheet(actor(ADMIN), sheet.id, 'APPROVE', decision),
      ).resolves.toMatchObject({ version: approved.version, replayed: true });
      duplicateIntentOnce(w);
      await refused(
        () =>
          w.helper.decideTimesheet(actor(ADMIN), sheet.id, 'APPROVE', {
            ...decision,
            expected_version: 2,
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('allows one timesheet per employee and period, and refuses a bad period or another school', async () => {
      const w = createWorld();
      await w.helper.prepareTimesheet(actor(HOD), period());

      await refused(
        () => w.helper.prepareTimesheet(actor(HOD), period()),
        409,
        WL_CODES.TIMESHEET_EXISTS,
      );
      await refused(
        () =>
          w.helper.prepareTimesheet(
            actor(HOD),
            period({ period_start: '2026-03-12', period_end: '2026-03-10' }),
          ),
        422,
        WL_CODES.TIMESHEET_PERIOD_INVALID,
      );
      await refused(
        () =>
          w.helper.prepareTimesheet(actor(ADMIN_X), period({ staff_id: S2 })),
        404,
      );
    });

    it('reads a timesheet for the employee and the managers of the leaf, but not a peer or an unknown id', async () => {
      const w = createWorld();
      const sheet = await w.helper.prepareTimesheet(actor(HOD), period());

      await expect(
        w.helper.getTimesheet(actor(U1), sheet.id),
      ).resolves.toMatchObject({ id: sheet.id, observations: [] });
      await expect(
        w.helper.getTimesheet(actor(ADMIN), sheet.id),
      ).resolves.toMatchObject({ version: 1 });
      await refused(() => w.helper.getTimesheet(actor(U2), sheet.id), 404);
      await refused(
        () => w.helper.getTimesheet(actor(ADMIN), randomUUID()),
        404,
      );
      answer(w, 'timesheet_versions', 'findFirst', null, false);
      await refused(() => w.helper.getTimesheet(actor(ADMIN), sheet.id), 404);
    });

    it('replays an approval for the same intent and refuses a changed payload', async () => {
      const w = createWorld();
      const sheet = await w.helper.prepareTimesheet(actor(HOD), period());
      const dto = {
        expected_version: 1,
        review: {},
        intent_id: intent(),
      } as D.TimesheetDecisionDto;
      const first = await w.helper.decideTimesheet(
        actor(ADMIN),
        sheet.id,
        'APPROVE',
        dto,
      );

      await expect(
        w.helper.decideTimesheet(actor(ADMIN), sheet.id, 'APPROVE', dto),
      ).resolves.toMatchObject({ version: first.version, replayed: true });
      await refused(
        () =>
          w.helper.decideTimesheet(actor(ADMIN), sheet.id, 'APPROVE', {
            ...dto,
            expected_version: 2,
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('refuses an unknown timesheet, another school, and a head whose current version is missing', async () => {
      const w = createWorld();
      const sheet = await w.helper.prepareTimesheet(actor(HOD), period());

      await refused(() => approve(w, randomUUID()), 404);
      await refused(() => approve(w, sheet.id, 1, ADMIN_X), 404);
      answer(w, 'timesheet_versions', 'findFirst', null);
      await refused(() => approve(w, sheet.id), 404);
    });

    it('loses the swap when another approver moves the head first', async () => {
      const w = createWorld();
      const sheet = await w.helper.prepareTimesheet(actor(HOD), period());
      answer(w, 'timesheets', 'updateMany', { count: 0 });

      await refused(() => approve(w, sheet.id), 409, WL_CODES.TIMESHEET_STALE);
    });

    it('lets two approvers race: exactly one new version, the other sees a stale version', async () => {
      const w = createWorld();
      const sheet = await w.helper.prepareTimesheet(actor(HOD), period());

      const results = await Promise.allSettled([
        approve(w, sheet.id, 1, ADMIN),
        approve(w, sheet.id, 1, HQ),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(w.rows('timesheet_versions')).toHaveLength(2);
    });
  });

  describe('assessment criteria', () => {
    const criteria = (extra: Partial<D.CriteriaDto> = {}): D.CriteriaDto => ({
      organization_id: O1,
      expected_version: 0,
      effective_from: '2026-01-01',
      criteria: [{ code: 'C1', label: 'Planning' }],
      permitted_sources: ['OBSERVATION_NOTES', 'TIMESHEET_VERSION'],
      intent_id: intent(),
      ...extra,
    });

    it('replays the same intent and refuses a changed payload', async () => {
      const w = createWorld();
      const dto = criteria();
      const first = await w.helper.publishCriteria(actor(ADMIN), dto);

      await expect(
        w.helper.publishCriteria(actor(ADMIN), dto),
      ).resolves.toEqual({ id: first.id, version: 1, replayed: true });
      await refused(
        () =>
          w.helper.publishCriteria(actor(ADMIN), {
            ...dto,
            permitted_sources: [],
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('refuses an unknown school and a manager of another school', async () => {
      const w = createWorld();

      await refused(
        () =>
          w.helper.publishCriteria(
            actor(ADMIN),
            criteria({ organization_id: randomUUID() }),
          ),
        404,
      );
      await refused(
        () => w.helper.publishCriteria(actor(ADMIN_X), criteria()),
        404,
      );
    });
  });

  describe('assessments', () => {
    const setup = async (w: World) => {
      await w.helper.publishCriteria(actor(ADMIN), {
        organization_id: O1,
        expected_version: 0,
        effective_from: '2026-01-01',
        criteria: [{ code: 'C1', label: 'Planning' }],
        permitted_sources: [
          'OBSERVATION_NOTES',
          'TIMESHEET_VERSION',
          'LEAVE_REQUEST_VERSION',
        ],
        intent_id: intent(),
      });
    };
    const assess = (extra: Partial<D.AssessmentDto> = {}): D.AssessmentDto => ({
      staff_id: S1,
      criteria_version: 1,
      purpose: 'PERFORMANCE_REVIEW',
      ratings: { C1: 3 },
      reasons: 'Observed three lessons',
      sources: [],
      expected_version: 0,
      intent_id: intent(),
      ...extra,
    });

    it('replays the same intent, refuses a changed payload and returns the winner of a race', async () => {
      const w = createWorld();
      await setup(w);
      const dto = assess();
      const first = await w.helper.recordAssessment(actor(HOD), dto);

      await expect(
        w.helper.recordAssessment(actor(HOD), dto),
      ).resolves.toMatchObject({
        assessment_id: first.assessment_id,
        replayed: true,
      });
      await refused(
        () =>
          w.helper.recordAssessment(actor(HOD), { ...dto, reasons: 'Changed' }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      duplicateIntentOnce(w);
      await expect(
        w.helper.recordAssessment(actor(HOD), dto),
      ).resolves.toMatchObject({ replayed: true });
      duplicateIntentOnce(w);
      await refused(
        () =>
          w.helper.recordAssessment(actor(HOD), {
            ...dto,
            reasons: 'Changed under the race',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('refuses an unknown employee, criteria version or assessment to correct', async () => {
      const w = createWorld();
      await setup(w);

      await refused(
        () =>
          w.helper.recordAssessment(
            actor(HOD),
            assess({ staff_id: randomUUID() }),
          ),
        404,
      );
      await refused(
        () =>
          w.helper.recordAssessment(
            actor(HOD),
            assess({ criteria_version: 7 }),
          ),
        404,
      );
      await refused(
        () =>
          w.helper.recordAssessment(
            actor(HOD),
            assess({ assessment_id: randomUUID(), expected_version: 1 }),
          ),
        404,
      );
      await refused(() => w.helper.recordAssessment(actor(U2), assess()), 404);
    });

    it('checks the assessor leaf before any replay, so a non-manager cannot read a committed assessment through its intent', async () => {
      const w = createWorld();
      await setup(w);
      const dto = assess();
      await w.helper.recordAssessment(actor(HOD), dto);

      await refused(
        () => w.helper.recordAssessment(actor(U2), dto),
        404,
        WL_CODES.NOT_FOUND,
      );
    });

    it('verifies the current version of a timesheet or leave evidence and refuses stale or unknown evidence', async () => {
      const w = createWorld();
      await setup(w);
      const sheet = await w.helper.prepareTimesheet(actor(HOD), {
        staff_id: S1,
        period_start: '2026-03-09',
        period_end: '2026-03-09',
        intent_id: intent(),
      });
      const versionId = String(w.rows('timesheet_versions')[0].id);
      const leaveVersion = randomUUID();
      w.rows('staff_leave_requests').push({
        id: 'lr-1',
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        version: 2,
      });
      w.rows('leave_request_versions').push({
        id: leaveVersion,
        tenant_id: T,
        organization_id: O1,
        staff_id: S1,
        leave_request_id: 'lr-1',
        version: 2,
      });

      await expect(
        w.helper.recordAssessment(
          actor(HOD),
          assess({
            sources: [
              { kind: 'TIMESHEET_VERSION', id: versionId, version: 1 },
              { kind: 'LEAVE_REQUEST_VERSION', id: leaveVersion, version: 2 },
            ],
          }),
        ),
      ).resolves.toMatchObject({ version: 1 });
      // the timesheet moved on: evidence at version 1 is now stale
      await w.helper.decideTimesheet(actor(ADMIN), sheet.id, 'APPROVE', {
        expected_version: 1,
        review: {},
        intent_id: intent(),
      } as D.TimesheetDecisionDto);
      await refused(
        () =>
          w.helper.recordAssessment(
            actor(HOD),
            assess({
              sources: [
                { kind: 'TIMESHEET_VERSION', id: versionId, version: 1 },
              ],
            }),
          ),
        409,
        WL_CODES.EVIDENCE_STALE,
      );
      await refused(
        () =>
          w.helper.recordAssessment(
            actor(HOD),
            assess({
              sources: [
                { kind: 'TIMESHEET_VERSION', id: randomUUID(), version: 1 },
              ],
            }),
          ),
        404,
      );
      await refused(
        () =>
          w.helper.recordAssessment(
            actor(HOD),
            assess({
              sources: [
                { kind: 'LEAVE_REQUEST_VERSION', id: randomUUID(), version: 1 },
              ],
            }),
          ),
        404,
      );
    });

    it('refuses an earlier version row that is named with the current version number', async () => {
      const w = createWorld();
      await setup(w);
      const sheet = await w.helper.prepareTimesheet(actor(HOD), {
        staff_id: S1,
        period_start: '2026-03-09',
        period_end: '2026-03-09',
        intent_id: intent(),
      });
      const firstRow = String(w.rows('timesheet_versions')[0].id);
      await w.helper.decideTimesheet(actor(ADMIN), sheet.id, 'APPROVE', {
        expected_version: 1,
        review: {},
        intent_id: intent(),
      } as D.TimesheetDecisionDto);
      const head = w.rows('timesheets')[0];
      const claimed = Number(head.current_version);
      expect(claimed).toBeGreaterThan(1);
      // the old row id with the head's version number is not current evidence
      await refused(
        () =>
          w.helper.recordAssessment(
            actor(HOD),
            assess({
              sources: [
                { kind: 'TIMESHEET_VERSION', id: firstRow, version: claimed },
              ],
            }),
          ),
        404,
      );
    });

    it('rates only the criteria the requested version publishes and writes nothing otherwise', async () => {
      const w = createWorld();
      await setup(w);
      const bad = (ratings: unknown, reason: string) =>
        refused(
          () =>
            w.helper.recordAssessment(
              actor(HOD),
              assess({ ratings: ratings as never }),
            ),
          422,
          WL_CODES.RATINGS_INVALID,
        ).then((error) => expect(error.details).toMatchObject({ reason }));

      await bad({ C9: 3 }, 'UNKNOWN_CRITERION');
      await bad({ C1: 3, secret_note: 'x' }, 'UNKNOWN_CRITERION');
      await bad({}, 'EMPTY');
      await bad({ C1: { nested: true } }, 'INVALID_VALUE');
      await bad({ C1: null }, 'INVALID_VALUE');
      await bad({ C1: '   ' }, 'INVALID_VALUE');
      await bad({ C1: 'x'.repeat(101) }, 'INVALID_VALUE');
      await bad({ C1: 1e9 }, 'INVALID_VALUE');
      await bad({ C1: Number.POSITIVE_INFINITY }, 'INVALID_VALUE');
      await bad([3], 'NOT_AN_OBJECT');
      expect(w.rows('performance_assessments')).toEqual([]);
      expect(w.rows('performance_assessment_versions')).toEqual([]);

      // a number or a short label for a published criterion is recorded as given
      await expect(
        w.helper.recordAssessment(
          actor(HOD),
          assess({ ratings: { C1: 'Meets expectations' } }),
        ),
      ).resolves.toMatchObject({ version: 1 });
    });

    it('marks evidence it can verify and evidence that only the caller asserted, and shows the employee which is which', async () => {
      const w = createWorld();
      await setup(w);
      await w.helper.prepareTimesheet(actor(HOD), {
        staff_id: S1,
        period_start: '2026-03-09',
        period_end: '2026-03-09',
        intent_id: intent(),
      });
      const versionId = String(w.rows('timesheet_versions')[0].id);
      const notes = randomUUID();

      const recorded = await w.helper.recordAssessment(
        actor(HOD),
        assess({
          sources: [
            { kind: 'TIMESHEET_VERSION', id: versionId, version: 1 },
            { kind: 'OBSERVATION_NOTES', id: notes, version: 4 },
          ],
        }),
      );

      expect(recorded.source_versions).toEqual([
        {
          kind: 'TIMESHEET_VERSION',
          id: versionId,
          version: 1,
          verified: true,
        },
        { kind: 'OBSERVATION_NOTES', id: notes, version: 4, verified: false },
      ]);
      // what the employee inspects carries the same marks
      const seen = await w.helper.getAssessment(
        actor(U1),
        recorded.assessment_id,
      );
      expect(seen.evidence).toEqual(recorded.source_versions);
      // a version whose head row has vanished is refused, never verified against
      // the version the caller named
      answer(w, 'timesheets', 'findFirst', null);
      await refused(
        () =>
          w.helper.recordAssessment(
            actor(HOD),
            assess({
              assessment_id: recorded.assessment_id,
              expected_version: 1,
              sources: [
                { kind: 'TIMESHEET_VERSION', id: versionId, version: 1 },
              ],
            }),
          ),
        404,
      );
    });

    it('records an assessment correction that links the prior version, and loses a swap cleanly', async () => {
      const w = createWorld();
      await setup(w);
      const first = await w.helper.recordAssessment(actor(HOD), assess());

      const fix = await w.helper.recordAssessment(
        actor(HOD),
        assess({
          assessment_id: first.assessment_id,
          expected_version: 1,
          corrects_version: 1,
          reasons: 'Corrected',
        }),
      );
      expect(fix.version).toBe(2);

      answer(w, 'performance_assessments', 'updateMany', { count: 0 });
      await refused(
        () =>
          w.helper.recordAssessment(
            actor(HOD),
            assess({
              assessment_id: first.assessment_id,
              expected_version: 2,
              corrects_version: 2,
            }),
          ),
        409,
        WL_CODES.ASSESSMENT_STALE,
      );
    });

    it('shows the assessor the conflict check and the employee the can-respond flags; an outsider sees not found', async () => {
      const w = createWorld();
      await setup(w);
      const made = await w.helper.recordAssessment(actor(HOD), assess());

      const asAssessor = await w.helper.getAssessment(
        actor(HOD),
        made.assessment_id,
      );
      const asSubject = await w.helper.getAssessment(
        actor(U1),
        made.assessment_id,
      );

      expect(asAssessor).toMatchObject({
        conflict_check: expect.objectContaining({ passed: true }),
        can_respond: false,
      });
      expect(asSubject.conflict_check).toBeUndefined();
      expect(asSubject).toMatchObject({ can_respond: true, can_appeal: true });
      await refused(
        () => w.helper.getAssessment(actor(U2), made.assessment_id),
        404,
      );
      await refused(() => w.helper.getAssessment(actor(U1), randomUUID()), 404);
      // an assessor whose manager role was revoked can no longer read it
      const roles = w.rows('user_roles');
      const kept = roles.filter((r) => r.user_id !== HOD);
      roles.splice(0, roles.length, ...kept);
      await refused(
        () => w.helper.getAssessment(actor(HOD), made.assessment_id),
        404,
      );
      expect(
        await w.helper.getAssessment(actor(U1), made.assessment_id),
      ).toMatchObject({ can_respond: true });
      answer(w, 'performance_assessment_versions', 'findFirst', null, false);
      await refused(
        () => w.helper.getAssessment(actor(U1), made.assessment_id),
        404,
      );
    });

    it('lets only the employee and the recorded assessor read: another manager of the same leaf sees not found', async () => {
      const w = createWorld();
      await setup(w);
      const made = await w.helper.recordAssessment(actor(HOD), assess());

      // HOD2 (a second head of department of O1) and the principal HQ hold
      // manager roles on the leaf but did not record this assessment
      await refused(
        () => w.helper.getAssessment(actor(HOD2), made.assessment_id),
        404,
      );
      await refused(
        () => w.helper.getAssessment(actor(HQ), made.assessment_id),
        404,
      );
      await expect(
        w.helper.getAssessment(actor(HOD), made.assessment_id),
      ).resolves.toMatchObject({ assessment_id: made.assessment_id });
      await expect(
        w.helper.getAssessment(actor(U1), made.assessment_id),
      ).resolves.toMatchObject({ assessment_id: made.assessment_id });
    });

    it('recognises the employee by the legacy staff.profile_id as well as user_id', async () => {
      const w = createWorld();
      await setup(w);
      // the staff row is keyed by profile_id; the head stores another user id
      const row = w.rows('staff')[0];
      row.user_id = randomUUID();
      row.profile_id = U1;
      const made = await w.helper.recordAssessment(actor(HOD), assess());
      expect(w.rows('performance_assessments')[0].subject_user_id).not.toBe(U1);

      await expect(
        w.helper.getAssessment(actor(U1), made.assessment_id),
      ).resolves.toMatchObject({ can_respond: true });
      await expect(
        w.helper.respondToAssessment(
          actor(U1),
          made.assessment_id,
          'RESPONSE',
          {
            assessment_version: 1,
            kind: 'RESPONSE',
            body: 'My view',
            intent_id: intent(),
          },
        ),
      ).resolves.toMatchObject({ kind: 'RESPONSE' });
      // a stranger is still not the employee
      await refused(
        () =>
          w.helper.respondToAssessment(
            actor(U2),
            made.assessment_id,
            'RESPONSE',
            {
              assessment_version: 1,
              kind: 'RESPONSE',
              body: 'Not mine',
              intent_id: intent(),
            },
          ),
        404,
      );
    });

    it('lets only the assessed employee respond; replays, conflicts and races are explicit', async () => {
      const w = createWorld();
      await setup(w);
      const made = await w.helper.recordAssessment(actor(HOD), assess());
      const dto = {
        assessment_version: 1,
        kind: 'RESPONSE' as const,
        body: 'My view',
        intent_id: intent(),
      };
      const first = await w.helper.respondToAssessment(
        actor(U1),
        made.assessment_id,
        'RESPONSE',
        dto,
      );

      await expect(
        w.helper.respondToAssessment(
          actor(U1),
          made.assessment_id,
          'RESPONSE',
          dto,
        ),
      ).resolves.toMatchObject({ id: first.id, replayed: true });
      await refused(
        () =>
          w.helper.respondToAssessment(
            actor(U1),
            made.assessment_id,
            'RESPONSE',
            {
              ...dto,
              body: 'Changed',
            },
          ),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      duplicateIntentOnce(w);
      await expect(
        w.helper.respondToAssessment(
          actor(U1),
          made.assessment_id,
          'RESPONSE',
          dto,
        ),
      ).resolves.toMatchObject({ replayed: true });
      duplicateIntentOnce(w);
      await refused(
        () =>
          w.helper.respondToAssessment(
            actor(U1),
            made.assessment_id,
            'RESPONSE',
            { ...dto, body: 'Changed under the race' },
          ),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      // the assessor, a peer, an unknown assessment and a future version
      for (const who of [HOD, U2]) {
        await refused(
          () =>
            w.helper.respondToAssessment(
              actor(who),
              made.assessment_id,
              'RESPONSE',
              {
                ...dto,
                intent_id: intent(),
              },
            ),
          404,
        );
      }
      await refused(
        () =>
          w.helper.respondToAssessment(actor(U1), randomUUID(), 'RESPONSE', {
            ...dto,
            intent_id: intent(),
          }),
        404,
      );
      await refused(
        () =>
          w.helper.respondToAssessment(
            actor(U1),
            made.assessment_id,
            'APPEAL',
            {
              assessment_version: 9,
              body: 'x',
              intent_id: intent(),
            },
          ),
        404,
      );
    });
  });

  describe('payroll time input', () => {
    const cohort = randomUUID();
    const createCohortWorld = (): World => {
      const w = createWorld();
      frozenCohort(w, 'FROZEN', O1, cohort);
      return w;
    };
    const input = (
      source_id: string,
      extra: Partial<D.PayrollTimeInputDto> = {},
    ): D.PayrollTimeInputDto => ({
      cohort_id: cohort,
      staff_id: S1,
      source_kind: 'TIMESHEET',
      source_id,
      policy_ref: 'CALC-1',
      intent_id: intent(),
      ...extra,
    });
    /** An approved timesheet version with 480 approved minutes on Monday 2026-03-09. */
    const approvedVersion = async (w: World, staffId = S1) => {
      await w.helper.putCapability(actor(ADMIN), 'MANUAL', {
        organization_id: O1,
        enabled: true,
      });
      const schedule = await w.helper.draftSchedule(actor(ADMIN), {
        staff_id: staffId,
        expected_version: 0,
        effective_from: '2026-03-02',
        shifts,
        intent_id: intent(),
      });
      await w.helper.publishSchedule(actor(ADMIN), schedule.id, {
        notice_ref: 'N-1',
        intent_id: intent(),
      });
      await w.helper.recordManualObservation(actor(HOD), {
        staff_id: staffId,
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 300,
        intent_id: intent(),
      } as D.ManualEntryDto);
      const sheet = await w.helper.prepareTimesheet(actor(HOD), {
        staff_id: staffId,
        period_start: '2026-03-09',
        period_end: '2026-03-09',
        intent_id: intent(),
      });
      await w.helper.decideTimesheet(actor(ADMIN), sheet.id, 'APPROVE', {
        expected_version: 1,
        review: {},
        intent_id: intent(),
      } as D.TimesheetDecisionDto);
      const versions = w
        .rows('timesheet_versions')
        .filter((v) => v.timesheet_id === sheet.id);
      return String(versions[versions.length - 1].id);
    };

    it('replays the same intent, refuses a changed payload and returns the winner of a race', async () => {
      const w = createCohortWorld();
      const version = await approvedVersion(w);
      const dto = input(version);
      const first = await w.helper.admitPayrollTimeInput(actor(ADMIN), dto);

      await expect(
        w.helper.admitPayrollTimeInput(actor(ADMIN), dto),
      ).resolves.toEqual({
        id: first.id,
        source_kind: 'TIMESHEET',
        replayed: true,
      });
      await refused(
        () =>
          w.helper.admitPayrollTimeInput(actor(ADMIN), {
            ...dto,
            policy_ref: 'CALC-2',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      duplicateIntentOnce(w);
      await expect(
        w.helper.admitPayrollTimeInput(actor(ADMIN), dto),
      ).resolves.toMatchObject({ id: first.id, replayed: true });
      duplicateIntentOnce(w);
      await refused(
        () =>
          w.helper.admitPayrollTimeInput(actor(ADMIN), {
            ...dto,
            policy_ref: 'CALC-2',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('fails closed when the head of the timesheet version is missing', async () => {
      const w = createCohortWorld();
      const version = await approvedVersion(w);
      answer(w, 'timesheets', 'findFirst', null);

      await refused(
        () => w.helper.admitPayrollTimeInput(actor(ADMIN), input(version)),
        404,
      );
      expect(w.rows('payroll_time_inputs')).toEqual([]);
    });

    it('refuses to decide on a truncated read of the inputs already in the cohort', async () => {
      const w = createCohortWorld();
      const version = await approvedVersion(w);
      answer(
        w,
        'payroll_time_inputs',
        'findMany',
        Array.from({ length: 51 }, () => ({
          id: randomUUID(),
          cohort_id: cohort,
          staff_id: S1,
          source_kind: 'LEAVE',
          adjusts_id: null,
        })),
      );

      await expect(
        w.helper.admitPayrollTimeInput(actor(ADMIN), input(version)),
      ).rejects.toThrow('Cannot answer this request completely');
      expect(w.rows('payroll_time_inputs')).toEqual([]);
    });

    it('admits only into a frozen payroll cohort of the same tenant and leaf', async () => {
      const w = createCohortWorld();
      const version = await approvedVersion(w);
      const open = frozenCohort(w, 'OPEN');
      const foreign = frozenCohort(w, 'FROZEN', O2);

      // a fabricated cohort id and a cohort of another leaf do not exist for this caller
      await refused(
        () =>
          w.helper.admitPayrollTimeInput(
            actor(ADMIN),
            input(version, { cohort_id: randomUUID() }),
          ),
        404,
      );
      await refused(
        () =>
          w.helper.admitPayrollTimeInput(
            actor(ADMIN),
            input(version, { cohort_id: foreign }),
          ),
        404,
      );
      // a real cohort that is not frozen yet is refused as such
      await refused(
        () =>
          w.helper.admitPayrollTimeInput(
            actor(ADMIN),
            input(version, { cohort_id: open }),
          ),
        409,
        WL_CODES.PAYROLL_COHORT_NOT_FROZEN,
      );
      expect(w.rows('payroll_time_inputs')).toEqual([]);
      await expect(
        w.helper.admitPayrollTimeInput(actor(ADMIN), input(version)),
      ).resolves.toMatchObject({ source_kind: 'TIMESHEET' });
    });

    it('refuses an unknown source, an unknown adjusted input, a source of another employee and another school', async () => {
      const w = createCohortWorld();
      const version = await approvedVersion(w);

      await refused(
        () => w.helper.admitPayrollTimeInput(actor(ADMIN), input(randomUUID())),
        404,
      );
      await refused(
        () =>
          w.helper.admitPayrollTimeInput(
            actor(ADMIN),
            input(randomUUID(), { source_kind: 'LEAVE' }),
          ),
        404,
      );
      await refused(
        () =>
          w.helper.admitPayrollTimeInput(
            actor(ADMIN),
            input(version, { adjusts_id: randomUUID() }),
          ),
        404,
        WL_CODES.PAYROLL_ADJUSTS_UNKNOWN,
      );
      // the version belongs to S1: asking for it as S2 finds no such source
      await refused(
        () =>
          w.helper.admitPayrollTimeInput(
            actor(ADMIN),
            input(version, { staff_id: S2 }),
          ),
        404,
      );
      await refused(
        () => w.helper.admitPayrollTimeInput(actor(ADMIN_X), input(version)),
        404,
      );
      await refused(
        () => w.helper.admitPayrollTimeInput(actor(HOD), input(version)),
        404,
      );
    });

    /** A decision as the pipeline leaves it: taken ON version 1, head moved to 2. */
    const decided = (
      w: World,
      head: { version: number; status: string } | null,
    ) => {
      const decision = randomUUID();
      const request = randomUUID();
      const snapshot = randomUUID();
      if (head) {
        w.rows('staff_leave_requests').push({
          id: request,
          tenant_id: T,
          organization_id: O1,
          staff_id: S3,
          ...head,
        });
      }
      w.rows('leave_request_versions').push({
        id: snapshot,
        tenant_id: T,
        organization_id: O1,
        leave_request_id: request,
        version: 1,
      });
      w.rows('leave_decisions').push({
        id: decision,
        tenant_id: T,
        organization_id: O1,
        leave_request_id: request,
        leave_request_version_id: snapshot,
        staff_id: S3,
        decision: 'APPROVED',
        approved_days: { n: 2, toFixed: (d: number) => (2).toFixed(d) },
      });
      return decision;
    };

    it('reads the approved days of a leave decision, never a requested figure', async () => {
      const w = createCohortWorld();
      const decision = decided(w, { version: 2, status: 'approved' });

      await expect(
        w.helper.admitPayrollTimeInput(
          actor(ADMIN),
          input(decision, { source_kind: 'LEAVE', staff_id: S3 }),
        ),
      ).resolves.toMatchObject({ unit: 'DAYS', quantity: '2.00' });
    });

    it('refuses a leave decision its request has moved past, or whose request cannot be read', async () => {
      const w = createCohortWorld();
      for (const head of [
        { version: 3, status: 'cancelled' }, // approved, then cancelled
        { version: 3, status: 'approved' }, // a later decision moved the head on
        { version: 2, status: 'cancelled' }, // the head no longer stands approved
        null, // the request is gone: nothing proves the decision is current
      ]) {
        await refused(
          () =>
            w.helper.admitPayrollTimeInput(
              actor(ADMIN),
              input(decided(w, head), { source_kind: 'LEAVE', staff_id: S3 }),
            ),
          422,
          WL_CODES.PAYROLL_CONFLICTING,
        );
      }
      expect(w.rows('payroll_time_inputs')).toEqual([]);
    });
  });

  describe('structural guards run on the live paths', () => {
    it('refuses to publish a schedule whose plan would create a clock event, timesheet, leave decision or payroll input', async () => {
      const w = createWorld();
      const row = await w.helper.draftSchedule(actor(ADMIN), draft());
      const plan = policy.planSchedulePublish;
      jest
        .spyOn(policy, 'planSchedulePublish')
        .mockImplementation((...args) => ({
          ...plan(...args),
          side_effects: {
            time_observations: 0,
            timesheets: 1,
            leave_decisions: 0,
            payroll_input_count: 0,
          },
        }));

      await refused(
        () =>
          w.helper.publishSchedule(actor(ADMIN), row.id, {
            notice_ref: 'N',
            intent_id: intent(),
          }),
        422,
        WL_CODES.SCHEDULE_NOT_EVIDENCE,
      );
      expect(w.rows('work_schedule_versions')[0]).toMatchObject({
        status: 'DRAFT',
      });
    });

    it('refuses to record an assessment whose plan would commit a pay, promotion, discipline or termination effect', async () => {
      const w = createWorld();
      await w.helper.publishCriteria(actor(ADMIN), {
        organization_id: O1,
        expected_version: 0,
        effective_from: '2026-01-01',
        criteria: [{ code: 'C1', label: 'Planning' }],
        permitted_sources: [],
        intent_id: intent(),
      });
      const plan = policy.planAssessment;
      jest.spyOn(policy, 'planAssessment').mockImplementation((input) => ({
        ...plan(input),
        effects: {
          pay: 'RAISE',
          promotion: null,
          discipline: null,
          termination: null,
        } as never,
      }));

      await refused(
        () =>
          w.helper.recordAssessment(actor(HOD), {
            staff_id: S1,
            criteria_version: 1,
            purpose: 'PERFORMANCE_REVIEW',
            ratings: { C1: 1 },
            reasons: 'Observed',
            sources: [],
            expected_version: 0,
            intent_id: intent(),
          }),
        422,
        WL_CODES.EFFECT_NOT_ADMITTED,
      );
      expect(w.rows('performance_assessment_versions')).toEqual([]);
    });
  });

  describe('admission', () => {
    it('is closed before any read when the flag is off, and unavailable when the flag store fails', async () => {
      const w = createWorld();
      w.flags.isEnabled.mockResolvedValue(false);
      const spy = jest.spyOn(w.prisma as never, '$transaction');

      await refused(
        () => w.helper.createTermVersion(actor(ADMIN), S1, term()),
        404,
        WL_CODES.DISABLED,
      );
      w.flags.isEnabled.mockRejectedValue(new Error('down'));
      await refused(
        () => w.helper.getTimesheet(actor(ADMIN), randomUUID()),
        503,
        WL_CODES.AUTHORITY_UNAVAILABLE,
      );
      expect(spy).not.toHaveBeenCalled();
      expect(w.db.writes).toEqual([]);
    });
  });
});
