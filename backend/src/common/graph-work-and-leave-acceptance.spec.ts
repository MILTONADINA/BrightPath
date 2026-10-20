/**
 * Acceptance suite for feature 43 (BPA-WORK-AND-LEAVE), PRODUCT-D5.
 *
 * Every scenario drives the REAL controllers, helpers and policy against the
 * in-memory Prisma double in test/support/work-and-leave-memory-db.ts (stateful,
 * unique keys, advisory-lock serialisation, rollback). The database-only
 * guarantees (EXCLUDE, CHECK, append-only and ledger triggers) are proved by
 * direct SQL against PostgreSQL in the migration proof.
 */
import { BadRequestException, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PATH_METADATA } from '@nestjs/common/constants';
import { StaffHodController } from '../staff/staff-hod.controller';
import { StaffByUserController } from '../staff/staff-by-user.controller';
import { StaffController } from '../staff/staff.controller';
import { WorkAndLeaveController } from '../staff/work-and-leave.controller';
import { LeaveController } from '../staff/leave/leave.controller';
import * as D from '../staff/dto/work-and-leave.dto';
import { CreateStaffDto } from '../staff/dto/create-staff.dto';
import { UpdateStaffDto } from '../staff/dto/update-staff.dto';
import {
  evaluateCardRead,
  evaluateQrScan,
  planLeaveDecision,
} from './graph-work-and-leave-policy-helper';
import {
  ADMIN,
  ADMIN_X,
  HOD,
  O1,
  HQ,
  S1,
  S2,
  S3,
  SX,
  T,
  U1,
  U2,
  actor,
  createWorld as world,
  frozenCohort,
  intent,
  refused,
  validates,
  type Dec,
  type Row,
} from '../../test/support/work-and-leave-memory-db';

const termBody = (extra: Partial<D.TermVersionDto> = {}): D.TermVersionDto => ({
  expected_version: 0,
  effective_from: '2026-01-01',
  reason: 'Hire',
  intent_id: intent(),
  ...extra,
});

/** Fields no ordinary manager's (or payroll's) leave response may carry. */
const CONFIDENTIAL_FIELDS = [
  'reason',
  'rejection_reason',
  'handover_notes',
  'supporting_document_url',
  'designated_decider_user_id',
  'tenant_id',
  'organization_id',
  'intent_id',
  'request_digest',
  'approved_by',
  'approved_at',
];

describe('graph-work-and-leave acceptance', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-EMPLOYMENT-CHANGE-AC-001 Concurrent term change is rejected on a stale base', async () => {
    const w = world();
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    // Given a staff member with employment terms at version 3
    await w.wl.terms(
      S1,
      termBody({ compensation_ref: 'COMP-1' }),
      actor(ADMIN),
    );
    await w.wl.terms(
      S1,
      termBody({
        expected_version: 1,
        effective_from: '2026-03-01',
        compensation_ref: 'COMP-2',
      }),
      actor(ADMIN),
    );
    await w.wl.terms(
      S1,
      termBody({
        expected_version: 2,
        effective_from: '2026-06-01',
        compensation_ref: 'COMP-3',
      }),
      actor(ADMIN),
    );
    // And administrator B has a pending edit based on version 3
    const pendingEditOfB = termBody({
      expected_version: 3,
      effective_from: '2026-09-01',
      reason: 'B edit',
    });
    // When administrator A changes the terms first
    const a = await w.wl.terms(
      S1,
      termBody({
        expected_version: 3,
        effective_from: '2026-08-01',
        compensation_ref: 'COMP-4',
        notice_ref: 'NOTICE-A',
      }),
      actor(ADMIN),
    );
    expect(a).toMatchObject({
      version: 4,
      prior_version_id: expect.any(String),
    });
    // And B's pending edit is then submitted, compare-and-swap rejects it
    const stale = await refused(
      () => w.wl.terms(S1, pendingEditOfB, actor(ADMIN)),
      409,
      'EMPLOYMENT.TERMS.STALE_BASE',
    );
    expect(stale.details).toMatchObject({
      expected_version: 3,
      current_version: 4,
    });
    // Then prior terms persist as readable history, none overwritten
    const history = (await w.wl.history(S1, {}, actor(ADMIN))).data;
    expect(history.map((v: { version: number }) => v.version)).toEqual([
      4, 3, 2, 1,
    ]);
    expect(
      history.map((v: { compensation_ref: string }) => v.compensation_ref),
    ).toEqual(['COMP-4', 'COMP-3', 'COMP-2', 'COMP-1']);
    expect(history[3]).toMatchObject({ effective_to: '2026-02-28' });
    // And the employee notice binds the exact new version
    const ack = await w.wl.notice(
      S1,
      4,
      { kind: 'NOTICE', intent_id: intent() },
      actor(U1),
    );
    expect(ack.term_version_id).toBe(a.id);
    // And a correction is a new linked version that keeps the corrected dates; an overlap emits the signal
    const fix = await w.wl.terms(
      S1,
      termBody({
        expected_version: 4,
        corrects_version: 4,
        effective_from: '2026-08-01',
        reason: 'Wrong reference',
        compensation_ref: 'COMP-4B',
      }),
      actor(ADMIN),
    );
    expect(fix).toMatchObject({ version: 5, corrects_version_id: a.id });
    expect(
      w.rows('employment_term_versions').find((r) => r.id === a.id),
    ).toMatchObject({ compensation_ref: 'COMP-4', superseded_by_id: fix.id });
    await refused(
      () =>
        w.wl.notice(
          S1,
          4,
          { kind: 'ACCEPTANCE', intent_id: intent() },
          actor(U1),
        ),
      409,
      'EMPLOYMENT.TERMS.ALREADY_CORRECTED',
    );
    await refused(
      () =>
        w.wl.terms(
          S1,
          termBody({ expected_version: 5, effective_from: '2026-08-01' }),
          actor(ADMIN),
        ),
      409,
      'EMPLOYMENT.TERMS.OVERLAP',
    );
    expect(
      warn.mock.calls.some((c) =>
        String(c[0]).includes('conflicting_effective_terms'),
      ),
    ).toBe(true);
    // Isolation: the sibling school's administrator and a peer see no such employee
    await refused(
      () =>
        w.wl.terms(
          S1,
          termBody({ expected_version: 5, effective_from: '2027-01-01' }),
          actor(ADMIN_X),
        ),
      404,
    );
    await refused(() => w.wl.history(S1, {}, actor(U2)), 404);
  });

  it('BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 Biometric capture is off and never enrolled through ordinary access', async () => {
    const w = world();
    // Given a tenant with ordinary identity and device access and no biometric impact assessment
    expect(w.rows('capture_capabilities')).toEqual([]);
    // When a user attempts to enrol biometrics: no route accepts it
    const routes = [
      WorkAndLeaveController,
      StaffHodController,
      StaffByUserController,
      StaffController,
      LeaveController,
    ].flatMap((c) =>
      Object.getOwnPropertyNames(c.prototype)
        .filter((n) => n !== 'constructor')
        .map((n) =>
          String(
            Reflect.getMetadata(
              PATH_METADATA,
              c.prototype[n as keyof typeof c.prototype],
            ) ?? '',
          ),
        ),
    );
    expect(
      routes.filter((p) =>
        /biometric|enrol|fingerprint|face|template/i.test(p),
      ),
    ).toEqual([]);
    // And the staff payloads refuse biometric material, so raw templates cannot enter staff records
    for (const field of [
      'biometric_template',
      'fingerprint',
      'face_embedding',
    ]) {
      await expect(
        validates(CreateStaffDto, {
          fullName: 'A B',
          email: 'a@b.co',
          role: 'teacher',
          hireDate: '2026-01-01',
          [field]: 'x',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        validates(UpdateStaffDto, { designation: 'Teacher', [field]: 'x' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    // Then the capability is off and cannot be turned on without both approvals, or at all here
    await refused(
      () =>
        w.wl.capability(
          'BIOMETRIC',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      'TIME.CAPABILITY.APPROVAL_REQUIRED',
    );
    await refused(
      () =>
        w.wl.capability(
          'BIOMETRIC',
          {
            organization_id: O1,
            enabled: true,
            impact_assessment_id: 'IA-1',
            accessible_alternative_id: 'ALT-1',
          },
          actor(ADMIN),
        ),
      422,
      'TIME.CAPABILITY.NOT_BUILT',
    );
    expect(w.rows('capture_capabilities')).toEqual([]);
    // And a failed capture is an observation gap: nothing is stored, nobody is accused
    expect(w.rows('time_observations')).toEqual([]);
    expect(w.rows('performance_assessments')).toEqual([]);
  });

  it('BP-EMPLOYMENT-CLOCK-CARD-AC-001 A reassigned or duplicated card cannot clock another employee', async () => {
    const w = world();
    // Given card capture is not built here: it cannot be enabled, so no card event is admitted
    await refused(
      () =>
        w.wl.capability(
          'CARD',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      'TIME.CAPABILITY.NOT_BUILT',
    );
    // And a card was reassigned from employee A to employee B and a duplicate exists
    const bindings = [
      { card_ref: 'card-9', staff_id: S2, state: 'ACTIVE' as const },
      { card_ref: 'card-9', staff_id: S1, state: 'REVOKED' as const },
    ];
    // When the old card is presented as A, the event is untrusted against the current binding
    const asA = evaluateCardRead({
      read: { card_ref: 'card-9', claimed_staff_id: S1, read_hash: 'r1' },
      bindings,
      seen_read_hashes: [],
    });
    expect(asA).toMatchObject({
      trusted: false,
      reason: 'REASSIGNED',
      creates_trusted_event: false,
      identity_reviewable: true,
    });
    // And card presence is not an approved timesheet or a payroll amount; a replay creates no second event
    expect(asA).toMatchObject({
      is_approved_timesheet: false,
      is_payroll_amount: false,
    });
    expect(
      evaluateCardRead({
        read: { card_ref: 'card-9', claimed_staff_id: S2, read_hash: 'r2' },
        bindings,
        seen_read_hashes: ['r2'],
      }),
    ).toMatchObject({ trusted: false, reason: 'REPLAYED' });
    // Then no card-sourced observation, timesheet or payroll row exists anywhere
    expect(
      w.rows('time_observations').filter((o) => o.source === 'CARD'),
    ).toEqual([]);
    expect(w.rows('timesheets')).toEqual([]);
    expect(w.rows('payroll_time_inputs')).toEqual([]);
  });

  it('manual time entry resolves the caller linked only by profile_id, like every other self path', async () => {
    const w = world();
    const PROFILE_ONLY = 'f0000000-0000-0000-0000-0000000000f1';
    await w.wl.capability(
      'MANUAL',
      { organization_id: O1, enabled: true },
      actor(ADMIN),
    );
    w.rows('staff').push({
      id: 'f0000000-0000-0000-0000-0000000000f2',
      tenant_id: T,
      organization_id: O1,
      user_id: null,
      profile_id: PROFILE_ONLY,
      deleted_at: null,
    });

    const entry = await w.wl.manual(
      {
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 300,
        intent_id: intent(),
      },
      actor(PROFILE_ONLY),
    );

    expect(entry).toMatchObject({
      staff_id: 'f0000000-0000-0000-0000-0000000000f2',
      source: 'MANUAL',
    });
  });

  it('BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 Location is not collected by ordinary attendance', async () => {
    const w = world();
    await w.wl.capability(
      'MANUAL',
      { organization_id: O1, enabled: true },
      actor(ADMIN),
    );
    // Given ordinary attendance is enabled and the location capability is off
    expect(
      w.rows('capture_capabilities').map((c) => [c.channel, c.enabled]),
    ).toEqual([['MANUAL', true]]);
    // When a staff member records attendance without a location
    const entry = await w.wl.manual(
      {
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 300,
        intent_id: intent(),
      },
      actor(U1),
    );
    // Then no location is requested or stored
    expect(
      Object.keys(w.rows('time_observations')[0]).filter((k) =>
        /lat|lon|loc|gps|geo|coord/i.test(k),
      ),
    ).toEqual([]);
    expect(entry).toMatchObject({ source: 'MANUAL', state: 'ACCEPTED' });
    // And a location-shaped field is refused outright
    for (const field of ['latitude', 'longitude', 'location', 'gps']) {
      await expect(
        validates(D.ManualEntryDto, {
          observed_at: '2026-03-09T07:55:00Z',
          uncertainty_seconds: 1,
          intent_id: intent(),
          [field]: 1,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    // And enabling location later requires necessity, privacy, alternatives and retention approvals
    await refused(
      () =>
        w.wl.capability(
          'LOCATION',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      'TIME.CAPABILITY.APPROVAL_REQUIRED',
    );
    // And a denied or missing reading never becomes absence: the day is simply unresolved
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    await w.wl.draft(
      {
        staff_id: S1,
        expected_version: 0,
        effective_from: '2026-03-02',
        shifts: [{ weekday: 2, starts_at: '08:00', ends_at: '16:00' }],
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const sched = w.rows('work_schedule_versions')[0];
    await w.wl.publish(
      String(sched.id),
      { notice_ref: 'N-1', intent_id: intent() },
      actor(ADMIN),
    );
    const sheet = await w.hod.prepareTimesheet(
      {
        staff_id: S1,
        period_start: '2026-03-10',
        period_end: '2026-03-10',
        intent_id: intent(),
      },
      actor(HOD),
    );
    expect((sheet.entries as Array<{ status: string }>)[0].status).toBe(
      'UNRESOLVED',
    );
    // And the unauthorized-monitoring signal stays at zero
    expect(
      warn.mock.calls.filter((c) =>
        String(c[0]).includes('unauthorized_monitoring'),
      ),
    ).toEqual([]);
  });

  it('BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 Manual entry records source, uncertainty and corrections', async () => {
    const w = world();
    await w.wl.capability(
      'MANUAL',
      { organization_id: O1, enabled: true },
      actor(ADMIN),
    );
    // Given manual time entry is admitted and a staff member has a missing clock event
    // When an authorized actor adds a manual entry and later corrects it
    const first = await w.wl.manual(
      {
        staff_id: S1,
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 900,
        intent_id: intent(),
      },
      actor(HOD),
    );
    const second = await w.wl.manual(
      {
        staff_id: S1,
        observed_at: '2026-03-09T07:40:00Z',
        uncertainty_seconds: 300,
        corrects_id: first.id,
        note: 'Gate log',
        intent_id: intent(),
      },
      actor(HOD),
    );
    // Then the entry records who entered it, the source and the time uncertainty
    expect(first).toMatchObject({
      source: 'MANUAL',
      entered_by: HOD,
      uncertainty_seconds: 900,
      state: 'ACCEPTED',
      corrects_id: null,
    });
    // And correction history is retained and the original observation stays visible
    expect(second.corrects_id).toBe(first.id);
    expect(w.rows('time_observations')).toHaveLength(2);
    await refused(
      () =>
        w.wl.manual(
          {
            staff_id: S1,
            observed_at: '2026-03-09T07:30:00Z',
            uncertainty_seconds: 1,
            corrects_id: first.id,
            intent_id: intent(),
          },
          actor(HOD),
        ),
      409,
      'TIME.OBSERVATION.ALREADY_CORRECTED',
    );
    // And a replay of the committed intent returns it; a missing or disputed observation implies nothing
    const again = await w.wl.manual(
      {
        staff_id: S1,
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 900,
        intent_id: w.rows('time_observations')[0].intent_id as string,
      },
      actor(HOD),
    );
    expect(again).toMatchObject({ id: first.id, replayed: true });
    await refused(
      () =>
        w.wl.manual(
          {
            observed_at: '2099-01-01T00:00:00Z',
            uncertainty_seconds: 1,
            intent_id: intent(),
          },
          actor(U1),
        ),
      422,
      'TIME.OBSERVATION.IN_FUTURE',
    );
    await refused(
      () =>
        w.wl.manual(
          {
            staff_id: S1,
            observed_at: '2026-03-09T07:00:00Z',
            uncertainty_seconds: 1,
            intent_id: intent(),
          },
          actor(U2),
        ),
      404,
    );
    await refused(
      () =>
        w.wl.manual(
          {
            staff_id: S1,
            observed_at: '2026-03-09T07:00:00Z',
            uncertainty_seconds: 1,
            intent_id: intent(),
          },
          actor(ADMIN_X),
        ),
      404,
    );
  });

  it('BP-EMPLOYMENT-CLOCK-QR-AC-001 A copied or replayed QR creates no trusted clock event', async () => {
    const w = world();
    // Given QR capture is not built here: it cannot be enabled
    await refused(
      () =>
        w.wl.capability(
          'QR',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      'TIME.CAPABILITY.NOT_BUILT',
    );
    // When a copied or replayed QR is scanned, or a wrong device or person binding is used
    const binding = { staff_id: S1, device_id: 'dev-1' };
    const scan = { token_hash: 'h1', device_id: 'dev-1', claimed_staff_id: S1 };
    const replay = evaluateQrScan({ scan, binding, seen_token_hashes: ['h1'] });
    const wrongDevice = evaluateQrScan({
      scan: { ...scan, device_id: 'dev-9' },
      binding,
      seen_token_hashes: [],
    });
    const wrongPerson = evaluateQrScan({
      scan: { ...scan, claimed_staff_id: S2 },
      binding,
      seen_token_hashes: [],
    });
    // Then no trusted clock event is created; the failure remains an observation gap, not misconduct proof
    for (const result of [replay, wrongDevice, wrongPerson]) {
      expect(result).toMatchObject({
        trusted: false,
        creates_trusted_event: false,
        observation_gap: true,
        misconduct_evidence: false,
      });
    }
    // And the attempt is audited with opaque ids only
    expect(replay.audit).toEqual({
      event: 'time.observation.disputed',
      reason: 'REPLAYED',
      staff_id: S1,
    });
    // And the platform holds no QR-sourced observation
    expect(
      w.rows('time_observations').filter((o) => o.source === 'QR'),
    ).toEqual([]);
  });

  it('BP-EMPLOYMENT-LEAVE-AC-001 Leave races reconcile to one state and exact balance with confidentiality', async () => {
    const w = world();
    // Given a staff member with one remaining leave day under the school's policy
    await w.leave.policy(
      {
        organization_id: O1,
        expected_version: 0,
        effective_from: '2026-01-01',
        leave_types: [
          { code: 'annual', label: 'Annual', half_days_allowed: false },
        ],
        authority_ref: 'SIGNED-1',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await w.leave.entry(
      S1,
      {
        leave_type: 'annual',
        entry_type: 'ACCRUAL',
        days: '1',
        effective_on: '2026-01-01',
        reason: 'one day',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    // And a request carrying a bereavement evidence reference
    const bereaved = await w.leave.createRequest(
      {
        tenant_id: T,
        intent_id: intent(),
        staff_id: S1,
        leave_type: 'annual',
        start_date: '2026-05-04T00:00:00Z',
        end_date: '2026-05-04T00:00:00Z',
        total_days: 1,
        reason: 'Funeral of my mother',
        reason_category: 'BEREAVEMENT',
        evidence: { category: 'BEREAVEMENT', reference: 'PAPER-044' },
      },
      actor(U1),
    );
    const other = await w.leave.createRequest(
      {
        tenant_id: T,
        intent_id: intent(),
        staff_id: S1,
        leave_type: 'annual',
        start_date: '2026-05-05T00:00:00Z',
        end_date: '2026-05-05T00:00:00Z',
        total_days: 1,
        reason: 'Errand',
      },
      actor(U1),
    );
    // When two decisions race for the last day
    const race = await Promise.allSettled([
      w.leave.decide(
        String(bereaved.id),
        { expected_version: 1, decision: 'APPROVED', intent_id: intent() },
        actor(HOD),
      ),
      w.leave.decide(
        String(other.id),
        { expected_version: 1, decision: 'APPROVED', intent_id: intent() },
        actor(ADMIN),
      ),
    ]);
    // Then one effective leave state and an exact balance remain
    expect(race.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const loser = race.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(loser.reason).toMatchObject({ code: 'LEAVE.BALANCE.INSUFFICIENT' });
    // And the decision response is the manager's projection, not the raw head:
    // category and dates only, no free text, evidence or internal bookkeeping
    const decided = (
      race.find((r) => r.status === 'fulfilled') as PromiseFulfilledResult<
        Record<string, unknown>
      >
    ).value;
    expect(decided).toMatchObject({ status: 'approved', version: 2 });
    for (const field of CONFIDENTIAL_FIELDS) {
      expect(decided).not.toHaveProperty(field);
    }
    expect(JSON.stringify(decided)).not.toMatch(/Funeral|Errand|PAPER-044/);
    expect((await w.leave.getBalance(S1, actor(U1)))[0]).toMatchObject({
      remaining_days: '0.00',
      policy_confirmed: true,
    });
    expect(
      w.rows('leave_balance_ledger').filter((e) => e.entry_type === 'DEBIT'),
    ).toHaveLength(1);
    // And ordinary managers and payroll see no health or bereavement detail
    const queue = (await w.leave.findAll({}, actor(HOD))).data as Array<
      Record<string, unknown>
    >;
    expect(JSON.stringify(queue)).not.toMatch(/Funeral|PAPER-044|Errand/);
    expect(
      queue.every(
        (r) =>
          !('reason' in r) &&
          !('supporting_document_url' in r) &&
          !('rejection_reason' in r),
      ),
    ).toBe(true);
    await refused(
      () => w.leave.evidence(String(bereaved.id), actor(ADMIN)),
      404,
    );
    const mine = await w.leave.evidence(String(bereaved.id), actor(U1));
    expect(mine.evidence).toEqual([
      expect.objectContaining({
        category: 'BEREAVEMENT',
        evidence_ref: 'PAPER-044',
      }),
    ]);
    expect(
      w.rows('audit_logs').some((a) => a.action === 'leave.evidence.read'),
    ).toBe(true);
    // And the cancellation refunds the debit exactly once
    const winner = race[0].status === 'fulfilled' ? bereaved : other;
    const cancelledByOwner = await w.leave.cancel(
      String(winner.id),
      { intent_id: intent() },
      actor(U1),
    );
    // (the requester sees their own request, never the table's bookkeeping)
    expect(cancelledByOwner).toMatchObject({ status: 'cancelled' });
    for (const field of [
      'tenant_id',
      'organization_id',
      'intent_id',
      'request_digest',
    ]) {
      expect(cancelledByOwner).not.toHaveProperty(field);
    }
    expect((await w.leave.getBalance(S1, actor(U1)))[0].remaining_days).toBe(
      '1.00',
    );
    await refused(
      () =>
        w.leave.cancel(String(winner.id), { intent_id: intent() }, actor(U1)),
      409,
      'LEAVE.REQUEST.TERMINAL',
    );
    // And a partial approval at the cutoff keeps the approved portion effective
    await w.leave.entry(
      S1,
      {
        leave_type: 'annual',
        entry_type: 'ACCRUAL',
        days: '4',
        effective_on: '2026-02-01',
        reason: 'top up',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const trip = await w.leave.createRequest(
      {
        tenant_id: T,
        intent_id: intent(),
        staff_id: S1,
        leave_type: 'annual',
        start_date: '2026-06-01T00:00:00Z',
        end_date: '2026-06-03T00:00:00Z',
        total_days: 3,
        reason: 'Trip',
      },
      actor(U1),
    );
    const partial = await w.leave.decide(
      String(trip.id),
      {
        expected_version: 1,
        decision: 'PARTIAL',
        approved_days: '2',
        reason: 'Cover is limited',
        intent_id: intent(),
      },
      actor(HOD),
    );
    expect(partial).toMatchObject({ status: 'partially_approved' });
    expect((await w.leave.getBalance(S1, actor(U1)))[0].remaining_days).toBe(
      '3.00',
    );
    // And the leave service being unavailable preserves the manual procedure, reconciled exactly once
    const paper = await w.leave.emergency(
      {
        staff_id: S2,
        leave_type: 'annual',
        start_date: '2026-08-03',
        end_date: '2026-08-04',
        paper_ref: 'PAPER-9',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const once = await w.leave.reconcile(
      paper.id,
      { intent_id: intent() },
      actor(ADMIN),
    );
    const twice = await w.leave.reconcile(
      paper.id,
      { intent_id: intent() },
      actor(ADMIN),
    );
    expect(twice).toMatchObject({
      request_id: once.request_id,
      replayed: true,
    });
    expect(
      w
        .rows('staff_leave_requests')
        .filter((r) =>
          String(r.reason).startsWith('Reconciled from paper record'),
        ),
    ).toHaveLength(1);
    // And a manager who cancels on the school's behalf gets the same minimum:
    // the cancellation response never carries the requester's free text
    const cancelledByManager = await w.leave.cancel(
      String(trip.id),
      { intent_id: intent() },
      actor(ADMIN),
    );
    expect(cancelledByManager).toMatchObject({ status: 'cancelled' });
    for (const field of CONFIDENTIAL_FIELDS) {
      expect(cancelledByManager).not.toHaveProperty(field);
    }
    expect(JSON.stringify(cancelledByManager)).not.toMatch(/Trip/);
  });

  it('BP-EMPLOYMENT-PERFORMANCE-AC-001 Ratings and absence never change pay or employment', async () => {
    const w = world();
    await w.wl.criteria(
      {
        organization_id: O1,
        expected_version: 0,
        effective_from: '2026-01-01',
        criteria: [{ code: 'C1', label: 'Planning' }],
        permitted_sources: ['ABSENCE_RECORD', 'OBSERVATION_NOTES'],
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const writesBefore = w.db.writes.length;
    // Given an assessment with a low rating, an absence record and a health-related input
    const recorded = await w.wl.assess(
      {
        staff_id: S1,
        criteria_version: 1,
        purpose: 'PERFORMANCE_REVIEW',
        ratings: { C1: 1 },
        reasons: 'Observed three lessons',
        sources: [{ kind: 'ABSENCE_RECORD', id: randomUUID(), version: 1 }],
        expected_version: 0,
        intent_id: intent(),
      },
      actor(HOD),
    );
    await refused(
      () =>
        w.wl.assess(
          {
            staff_id: S1,
            criteria_version: 1,
            purpose: 'PERFORMANCE_REVIEW',
            ratings: { C1: 1 },
            reasons: 'x',
            sources: [{ kind: 'HEALTH', id: randomUUID(), version: 1 }],
            expected_version: 0,
            intent_id: intent(),
          },
          actor(HOD),
        ),
      422,
      'PERFORMANCE.SOURCE.FORBIDDEN',
    );
    // When the assessment is recorded, no pay, discipline or employment record changes automatically
    expect(recorded.effects).toEqual({
      pay: null,
      promotion: null,
      discipline: null,
      termination: null,
    });
    const touched = new Set(w.db.writes.slice(writesBefore));
    expect([...touched].sort()).toEqual([
      'audit_logs',
      'performance_assessment_versions',
      'performance_assessments',
    ]);
    expect(w.rows('staff').every((s) => s.deleted_at === null)).toBe(true);
    // And the employee inspects the permitted evidence, responds and appeals
    const view = await w.wl.assessment(recorded.assessment_id, actor(U1));
    expect(view).toMatchObject({
      can_respond: true,
      can_appeal: true,
      evidence: [expect.objectContaining({ kind: 'ABSENCE_RECORD' })],
    });
    expect(view.conflict_check).toBeUndefined();
    await w.wl.respond(
      recorded.assessment_id,
      {
        assessment_version: 1,
        kind: 'ACCOMMODATION',
        body: 'I need a later slot',
        intent_id: intent(),
      },
      actor(U1),
    );
    await w.wl.appeal(
      recorded.assessment_id,
      { assessment_version: 1, body: 'I appeal', intent_id: intent() },
      actor(U1),
    );
    expect(w.rows('performance_responses').map((r) => r.kind)).toEqual([
      'ACCOMMODATION',
      'APPEAL',
    ]);
    // And any adverse effect needs its separate admitted human decision: none exists to call
    expect(w.rows('payroll_time_inputs')).toEqual([]);
    await refused(
      () =>
        w.wl.respond(
          recorded.assessment_id,
          {
            assessment_version: 1,
            kind: 'RESPONSE',
            body: 'x',
            intent_id: intent(),
          },
          actor(U2),
        ),
      404,
    );
    await refused(
      () => w.wl.assessment(recorded.assessment_id, actor(U2)),
      404,
    );
  });

  it('BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 Missing clock event is unresolved evidence, not absence', async () => {
    const w = world();
    // Given a staff member scheduled to work with no clock event, with biometric and location capture disabled
    await w.wl.draft(
      {
        staff_id: S1,
        expected_version: 0,
        effective_from: '2026-03-02',
        shifts: [1, 2, 3].map((weekday) => ({
          weekday,
          starts_at: '08:00',
          ends_at: '16:00',
        })),
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await w.wl.publish(
      String(w.rows('work_schedule_versions')[0].id),
      { notice_ref: 'N-1', intent_id: intent() },
      actor(ADMIN),
    );
    expect(w.rows('capture_capabilities')).toEqual([]);
    // When the day is reviewed and the timesheet is prepared
    const sheet = await w.hod.prepareTimesheet(
      {
        staff_id: S1,
        period_start: '2026-03-09',
        period_end: '2026-03-13',
        intent_id: intent(),
      },
      actor(HOD),
    );
    // Then the day shows unresolved time evidence rather than absence
    const entries = sheet.entries as Array<{
      date: string;
      status: string;
      proposed_minutes: number;
    }>;
    expect(entries.map((e) => e.status)).toEqual([
      'UNRESOLVED',
      'UNRESOLVED',
      'UNRESOLVED',
      'NOT_SCHEDULED',
      'NOT_SCHEDULED',
    ]);
    expect(entries.map((e) => e.status as string)).not.toContain('ABSENT');
    expect(entries.every((e) => e.proposed_minutes === 0)).toBe(true);
    expect(sheet.flags).toMatchObject({ unresolved_days: 3 });
    // And scheduled work, observed capture, approved timesheet, leave and payroll input stay distinct
    expect(w.rows('time_observations')).toEqual([]);
    expect(w.rows('payroll_time_inputs')).toEqual([]);
    expect(sheet).toMatchObject({ state: 'DRAFT', approved_by: null });
    // And biometric or location capture stays disabled, and a manual timesheet remains available
    await refused(
      () =>
        w.wl.capability(
          'LOCATION',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
    );
    await w.wl.capability(
      'MANUAL',
      { organization_id: O1, enabled: true },
      actor(ADMIN),
    );
    await w.wl.manual(
      {
        staff_id: S1,
        observed_at: '2026-03-09T08:00:00Z',
        uncertainty_seconds: 600,
        intent_id: intent(),
      },
      actor(HOD),
    );
    const afterManual = w.rows('time_observations');
    expect(afterManual).toHaveLength(1);
  });

  it('BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 Clock events and schedules cannot self-approve a timesheet', async () => {
    const w = world();
    await w.wl.capability(
      'MANUAL',
      { organization_id: O1, enabled: true },
      actor(ADMIN),
    );
    await w.wl.draft(
      {
        staff_id: S1,
        expected_version: 0,
        effective_from: '2026-03-02',
        shifts: [1, 2].map((weekday) => ({
          weekday,
          starts_at: '08:00',
          ends_at: '16:00',
        })),
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await w.wl.publish(
      String(w.rows('work_schedule_versions')[0].id),
      { notice_ref: 'N-1', intent_id: intent() },
      actor(ADMIN),
    );
    await w.wl.manual(
      {
        staff_id: S1,
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 300,
        intent_id: intent(),
      },
      actor(HOD),
    );
    // Given a timesheet with a disputed entry, a leave overlap and a stale version
    w.rows('time_observations').push({
      id: randomUUID(),
      tenant_id: T,
      organization_id: O1,
      staff_id: S1,
      source: 'MANUAL',
      observed_at: new Date('2026-03-10T07:00:00Z'),
      uncertainty_seconds: 0,
      state: 'DISPUTED',
      corrects_id: null,
      entered_by: HOD,
      intent_id: randomUUID(),
      request_digest: 'd',
    });
    w.rows('staff_leave_requests').push({
      id: randomUUID(),
      tenant_id: T,
      organization_id: O1,
      staff_id: S1,
      leave_type: 'annual',
      start_date: new Date('2026-03-12T00:00:00Z'),
      end_date: new Date('2026-03-12T00:00:00Z'),
      status: 'approved',
      version: 2,
    });
    // When clock events and schedule totals are computed, the result is only a draft
    const sheet = await w.hod.prepareTimesheet(
      {
        staff_id: S1,
        period_start: '2026-03-09',
        period_end: '2026-03-13',
        intent_id: intent(),
      },
      actor(HOD),
    );
    expect(sheet).toMatchObject({
      state: 'DRAFT',
      approved_by: null,
      flags: {
        disputed_entries: true,
        leave_overlap: true,
        unresolved_days: 0,
      },
    });
    expect(
      (sheet.entries as Array<{ status: string }>).map((e) => e.status),
    ).toEqual([
      'OBSERVED',
      'DISPUTED',
      'NOT_SCHEDULED',
      'ON_LEAVE',
      'NOT_SCHEDULED',
    ]);
    // Then no timesheet self-approves; disputes, leave overlap and a stale version need explicit review
    await refused(
      () =>
        w.hod.approveTimesheet(
          sheet.id,
          { expected_version: 1, intent_id: intent() },
          actor(HOD),
        ),
      422,
      'EMPLOYMENT.TIMESHEET.REVIEW_REQUIRED',
    );
    await refused(
      () =>
        w.hod.approveTimesheet(
          sheet.id,
          {
            expected_version: 3,
            review: { disputed_entries: true, leave_overlap: true },
            intent_id: intent(),
          },
          actor(HOD),
        ),
      409,
      'EMPLOYMENT.TIMESHEET.STALE_VERSION',
    );
    await refused(
      () =>
        w.hod.approveTimesheet(
          sheet.id,
          {
            expected_version: 1,
            review: { disputed_entries: true, leave_overlap: true },
            intent_id: intent(),
          },
          actor(U1),
        ),
      404,
    );
    // And approval or correction creates a new version, and the original observations are preserved
    const corrected = await w.hod.correctTimesheet(
      sheet.id,
      {
        expected_version: 1,
        entries: [{ date: '2026-03-10', approved_minutes: 240 }],
        reason: 'Left early with permission',
        intent_id: intent(),
      },
      actor(HOD),
    );
    expect(corrected).toMatchObject({
      version: 2,
      state: 'CORRECTED',
      approved_by: null,
    });
    await refused(
      () =>
        w.hod.correctTimesheet(
          sheet.id,
          {
            expected_version: 2,
            entries: [{ date: '2030-01-01', approved_minutes: 1 }],
            reason: 'x',
            intent_id: intent(),
          },
          actor(HOD),
        ),
      422,
      'EMPLOYMENT.TIMESHEET.CORRECTION_INVALID',
    );
    const approved = await w.hod.approveTimesheet(
      sheet.id,
      {
        expected_version: 2,
        review: { disputed_entries: true, leave_overlap: true },
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    expect(approved).toMatchObject({
      version: 3,
      state: 'APPROVED',
      approved_by: ADMIN,
    });
    expect(
      (
        approved.entries as Array<{ date: string; approved_minutes: number }>
      ).map((e) => e.approved_minutes),
    ).toEqual([480, 240, 0, 0, 0]);
    expect(w.rows('timesheet_versions')).toHaveLength(3);
    expect(w.rows('time_observations')).toHaveLength(2);
    // The manager who is also the subject cannot approve their own sheet
    const own = await w.hod.prepareTimesheet(
      {
        staff_id: S3,
        period_start: '2026-03-09',
        period_end: '2026-03-09',
        intent_id: intent(),
      },
      actor(HQ),
    );
    await refused(
      () =>
        w.hod.approveTimesheet(
          own.id,
          { expected_version: 1, review: {}, intent_id: intent() },
          actor(HOD),
        ),
      403,
      'EMPLOYMENT.TIMESHEET.SELF_APPROVAL',
    );
    const detail = await w.hod.timesheet(sheet.id, actor(U1));
    expect(detail).toMatchObject({ version: 3 });
    expect((detail.observations as unknown[]).length).toBe(2);
  });

  it('BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 A schedule is planned work and changes keep the prior schedule', async () => {
    const w = world();
    // Given a published schedule and an employee with notice obligations
    const first = await w.wl.draft(
      {
        staff_id: S1,
        expected_version: 0,
        effective_from: '2026-01-05',
        shifts: [{ weekday: 1, starts_at: '08:00', ends_at: '16:30' }],
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await w.wl.publish(
      first.id,
      { notice_ref: 'NOTICE-1', intent_id: intent() },
      actor(ADMIN),
    );
    // When the schedule is changed for a later effective date
    const second = await w.wl.draft(
      {
        staff_id: S1,
        expected_version: 1,
        effective_from: '2026-02-02',
        shifts: [{ weekday: 1, starts_at: '09:00', ends_at: '15:00' }],
        intent_id: intent(),
      },
      actor(HOD),
    );
    await refused(
      () =>
        w.wl.publish(
          second.id,
          { notice_ref: ' ', intent_id: intent() },
          actor(HOD),
        ),
      422,
      'EMPLOYMENT.SCHEDULE.NOTICE_REQUIRED',
    );
    const published = await w.wl.publish(
      second.id,
      { notice_ref: 'NOTICE-2', intent_id: intent() },
      actor(HOD),
    );
    // Then the prior effective schedule is preserved for its dates
    const prior = w
      .rows('work_schedule_versions')
      .find((r) => r.id === first.id) as Row;
    expect((prior.effective_to as Date).toISOString().slice(0, 10)).toBe(
      '2026-02-01',
    );
    expect(prior.shifts).toEqual([
      { weekday: 1, starts_at: '08:00', ends_at: '16:30' },
    ]);
    // And the employee notice obligation is recorded
    expect(published).toMatchObject({
      status: 'PUBLISHED',
      notice_ref: 'NOTICE-2',
    });
    // And the schedule is not a clock event, approved timesheet, leave decision or payroll input
    for (const table of [
      'time_observations',
      'timesheets',
      'timesheet_versions',
      'leave_decisions',
      'payroll_time_inputs',
    ]) {
      expect(w.rows(table)).toEqual([]);
    }
    await refused(
      () =>
        w.wl.draft(
          {
            staff_id: S1,
            expected_version: 0,
            effective_from: '2026-04-01',
            shifts: [],
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      409,
      'EMPLOYMENT.SCHEDULE.STALE_BASE',
    );
    await refused(
      () =>
        w.wl.draft(
          {
            staff_id: S1,
            expected_version: 2,
            effective_from: '2026-02-02',
            shifts: [],
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      409,
      'EMPLOYMENT.SCHEDULE.OVERLAP',
    );
    await refused(
      () =>
        w.wl.draft(
          {
            staff_id: S1,
            expected_version: 2,
            effective_from: '2026-04-01',
            shifts: [],
            intent_id: intent(),
          },
          actor(ADMIN_X),
        ),
      404,
    );
  });

  it('BP-PAYROLL-TIME-INPUT-AC-001 Only approved versioned time enters a payroll cohort', async () => {
    const w = world();
    await w.wl.capability(
      'MANUAL',
      { organization_id: O1, enabled: true },
      actor(ADMIN),
    );
    await w.wl.draft(
      {
        staff_id: S1,
        expected_version: 0,
        effective_from: '2026-03-02',
        shifts: [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }],
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await w.wl.publish(
      String(w.rows('work_schedule_versions')[0].id),
      { notice_ref: 'N', intent_id: intent() },
      actor(ADMIN),
    );
    await w.wl.manual(
      {
        staff_id: S1,
        observed_at: '2026-03-09T07:55:00Z',
        uncertainty_seconds: 60,
        intent_id: intent(),
      },
      actor(HOD),
    );
    const sheet = await w.hod.prepareTimesheet(
      {
        staff_id: S1,
        period_start: '2026-03-09',
        period_end: '2026-03-09',
        intent_id: intent(),
      },
      actor(HOD),
    );
    const cohort = frozenCohort(w);
    const draftVersion = String(w.rows('timesheet_versions')[0].id);
    // Given a frozen payroll cohort and unapproved clock data
    // When a payroll time input is submitted from unapproved clock data
    await refused(
      () =>
        w.wl.payroll(
          {
            cohort_id: cohort,
            staff_id: S1,
            source_kind: 'TIMESHEET',
            source_id: draftVersion,
            policy_ref: 'CALC-1',
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      422,
      'PAYROLL.INPUT.UNAPPROVED_SOURCE',
    );
    expect(w.rows('payroll_time_inputs')).toEqual([]);
    // Then approved versioned time is admitted with its source version
    const approved = await w.hod.approveTimesheet(
      sheet.id,
      { expected_version: 1, review: {}, intent_id: intent() },
      actor(ADMIN),
    );
    const approvedId = String(
      w.rows('timesheet_versions').find((v) => v.version === approved.version)
        ?.id,
    );
    const input = await w.wl.payroll(
      {
        cohort_id: cohort,
        staff_id: S1,
        source_kind: 'TIMESHEET',
        source_id: approvedId,
        policy_ref: 'CALC-1',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    expect(input).toMatchObject({
      unit: 'MINUTES',
      quantity: '480.00',
      source_id: approvedId,
    });
    // And conflicting versions are rejected, and a duplicate is refused
    await refused(
      () =>
        w.wl.payroll(
          {
            cohort_id: cohort,
            staff_id: S1,
            source_kind: 'TIMESHEET',
            source_id: approvedId,
            policy_ref: 'CALC-1',
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      409,
      'PAYROLL.INPUT.DUPLICATE',
    );
    const corrected = await w.hod.correctTimesheet(
      sheet.id,
      {
        expected_version: 2,
        entries: [{ date: '2026-03-09', approved_minutes: 450 }],
        reason: 'Late arrival',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await refused(
      () =>
        w.wl.payroll(
          {
            cohort_id: frozenCohort(w),
            staff_id: S1,
            source_kind: 'TIMESHEET',
            source_id: approvedId,
            policy_ref: 'CALC-1',
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      422,
      'PAYROLL.INPUT.CONFLICTING_VERSIONS',
    );
    // And a later correction is recorded as an attributable payroll adjustment
    const reapproved = await w.hod.approveTimesheet(
      sheet.id,
      { expected_version: corrected.version, review: {}, intent_id: intent() },
      actor(HQ),
    );
    const reapprovedId = String(
      w.rows('timesheet_versions').find((v) => v.version === reapproved.version)
        ?.id,
    );
    const adjustment = await w.wl.payroll(
      {
        cohort_id: cohort,
        staff_id: S1,
        source_kind: 'TIMESHEET',
        source_id: reapprovedId,
        adjusts_id: input.id,
        policy_ref: 'CALC-1',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    expect(adjustment).toMatchObject({
      adjusts_id: input.id,
      quantity: '450.00',
    });
    expect(w.rows('payroll_time_inputs').map((r) => r.created_by)).toEqual([
      ADMIN,
      ADMIN,
    ]);
    await refused(
      () =>
        w.wl.payroll(
          {
            cohort_id: cohort,
            staff_id: S1,
            source_kind: 'TIMESHEET',
            source_id: reapprovedId,
            policy_ref: 'CALC-1',
            intent_id: intent(),
          },
          actor(ADMIN_X),
        ),
      404,
    );
    // Leave enters only as approved days
    await w.leave.policy(
      {
        organization_id: O1,
        expected_version: 0,
        effective_from: '2026-01-01',
        leave_types: [
          { code: 'annual', label: 'Annual', half_days_allowed: false },
        ],
        authority_ref: 'SIGNED',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await w.leave.entry(
      S2,
      {
        leave_type: 'annual',
        entry_type: 'ACCRUAL',
        days: '5',
        effective_on: '2026-01-01',
        reason: 'grant',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const req = await w.leave.createRequest(
      {
        tenant_id: T,
        intent_id: intent(),
        staff_id: S2,
        leave_type: 'annual',
        start_date: '2026-06-01T00:00:00Z',
        end_date: '2026-06-03T00:00:00Z',
        total_days: 3,
        reason: 'Trip',
      },
      actor(U2),
    );
    await w.leave.decide(
      String(req.id),
      {
        expected_version: 1,
        decision: 'PARTIAL',
        approved_days: '2',
        reason: 'Cover',
        intent_id: intent(),
      },
      actor(HOD),
    );
    const decisionId = String(w.rows('leave_decisions')[0].id);
    const leaveInput = await w.wl.payroll(
      {
        cohort_id: cohort,
        staff_id: S2,
        source_kind: 'LEAVE',
        source_id: decisionId,
        policy_ref: 'CALC-1',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    expect(leaveInput).toMatchObject({ unit: 'DAYS', quantity: '2.00' });
    // And an approval that was later cancelled (and refunded) is superseded, so
    // conflicting leave versions are rejected and the cohort is unchanged
    const visit = await w.leave.createRequest(
      {
        tenant_id: T,
        intent_id: intent(),
        staff_id: S2,
        leave_type: 'annual',
        start_date: '2026-08-03T00:00:00Z',
        end_date: '2026-08-03T00:00:00Z',
        total_days: 1,
        reason: 'Visit',
      },
      actor(U2),
    );
    await w.leave.decide(
      String(visit.id),
      { expected_version: 1, decision: 'APPROVED', intent_id: intent() },
      actor(HOD),
    );
    const cancelledLater = String(w.rows('leave_decisions')[1].id);
    await w.leave.cancel(String(visit.id), { intent_id: intent() }, actor(U2));
    const inputsBefore = w.rows('payroll_time_inputs').length;
    await refused(
      () =>
        w.wl.payroll(
          {
            cohort_id: frozenCohort(w),
            staff_id: S2,
            source_kind: 'LEAVE',
            source_id: cancelledLater,
            policy_ref: 'CALC-1',
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      422,
      'PAYROLL.INPUT.CONFLICTING_VERSIONS',
    );
    expect(w.rows('payroll_time_inputs')).toHaveLength(inputsBefore);
    // A normal month of approved time is far above 10,000 minutes and is
    // admitted as minutes (22 weekdays of 8 hours); it is not refused as if it
    // were leave days
    const weekdays: string[] = [];
    for (let day = 2; day <= 31; day += 1) {
      const date = new Date(Date.UTC(2026, 2, day));
      if (date.getUTCDay() >= 1 && date.getUTCDay() <= 5) {
        weekdays.push(date.toISOString().slice(0, 10));
      }
    }
    expect(weekdays).toHaveLength(22);
    const march = await w.hod.prepareTimesheet(
      {
        staff_id: S1,
        period_start: '2026-03-02',
        period_end: '2026-03-31',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const marchCorrected = await w.hod.correctTimesheet(
      march.id,
      {
        expected_version: 1,
        entries: weekdays.map((date) => ({ date, approved_minutes: 480 })),
        reason: 'Full month, worked as scheduled',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const marchApproved = await w.hod.approveTimesheet(
      march.id,
      {
        expected_version: marchCorrected.version,
        review: {
          disputed_entries: true,
          leave_overlap: true,
          unresolved_days: true,
        },
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    expect(marchApproved.state).toBe('APPROVED');
    const marchVersion = String(
      w
        .rows('timesheet_versions')
        .find(
          (v) =>
            v.timesheet_id === march.id && v.version === marchApproved.version,
        )?.id,
    );
    const monthInput = await w.wl.payroll(
      {
        cohort_id: frozenCohort(w),
        staff_id: S1,
        source_kind: 'TIMESHEET',
        source_id: marchVersion,
        policy_ref: 'CALC-1',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    expect(monthInput).toMatchObject({ unit: 'MINUTES', quantity: '10560.00' });
  });

  it('BP-EMPLOYMENT-PERFORMANCE-AC-002 Assessments record exact criteria, refuse conflicts and keep one version on replay', async () => {
    const w = world();
    await w.wl.criteria(
      {
        organization_id: O1,
        expected_version: 0,
        effective_from: '2026-01-01',
        criteria: [{ code: 'C1', label: 'Planning' }],
        permitted_sources: ['OBSERVATION_NOTES'],
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const base = {
      staff_id: S1,
      criteria_version: 1,
      purpose: 'PERFORMANCE_REVIEW',
      ratings: { C1: 3 },
      reasons: 'Three lesson observations',
      sources: [{ kind: 'OBSERVATION_NOTES', id: randomUUID(), version: 1 }],
      expected_version: 0,
    };
    // Given an authorized assessor, published criteria and permitted source versions
    // When the assessor records the assessment with reasons, and the request is replayed
    const replayIntent = intent();
    const first = await w.wl.assess(
      { ...base, intent_id: replayIntent },
      actor(HOD),
    );
    const replay = await w.wl.assess(
      { ...base, intent_id: replayIntent },
      actor(HOD),
    );
    // Then the exact criteria and source versions are retained and replay preserves one assessment
    expect(replay).toMatchObject({
      replayed: true,
      assessment_id: first.assessment_id,
    });
    expect(w.rows('performance_assessments')).toHaveLength(1);
    expect(w.rows('performance_assessment_versions')[0]).toMatchObject({
      reasons: 'Three lesson observations',
      source_versions: [
        expect.objectContaining({ kind: 'OBSERVATION_NOTES', version: 1 }),
      ],
    });
    // And wrong employee, school, purpose, conflicts and stale evidence refuse or return a reviewable conflict
    await refused(
      () =>
        w.wl.assess({ ...base, staff_id: SX, intent_id: intent() }, actor(HOD)),
      404,
    );
    await refused(
      () =>
        w.wl.assess(
          { ...base, purpose: 'DISCIPLINE', intent_id: intent() },
          actor(HOD),
        ),
      422,
      'PERFORMANCE.PURPOSE.NOT_PERMITTED',
    );
    await refused(
      () =>
        w.wl.assess({ ...base, staff_id: S3, intent_id: intent() }, actor(HOD)),
      409,
      'PERFORMANCE.ASSESSMENT.CONFLICT',
    );
    await refused(
      () =>
        w.wl.assess(
          { ...base, declared_conflict: true, intent_id: intent() },
          actor(HOD),
        ),
      409,
      'PERFORMANCE.ASSESSMENT.CONFLICT',
    );
    await refused(
      () =>
        w.wl.assess(
          {
            ...base,
            sources: [
              { kind: 'STUDENT_FEEDBACK', id: randomUUID(), version: 1 },
            ],
            intent_id: intent(),
          },
          actor(HOD),
        ),
      422,
      'PERFORMANCE.SOURCE.NOT_PERMITTED',
    );
    await refused(
      () =>
        w.wl.assess(
          { ...base, criteria_version: 9, intent_id: intent() },
          actor(HOD),
        ),
      404,
    );
    await w.wl.criteria(
      {
        organization_id: O1,
        expected_version: 1,
        effective_from: '2026-06-01',
        criteria: [{ code: 'C1', label: 'Planning v2' }],
        permitted_sources: ['OBSERVATION_NOTES'],
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await refused(
      () =>
        w.wl.assess({ ...base, staff_id: S2, intent_id: intent() }, actor(HOD)),
      409,
      'PERFORMANCE.CRITERIA.STALE',
    );
    await refused(
      () =>
        w.wl.criteria(
          {
            organization_id: O1,
            expected_version: 1,
            effective_from: '2026-07-01',
            criteria: [{ code: 'C1', label: 'x' }],
            permitted_sources: [],
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      409,
      'PERFORMANCE.CRITERIA.STALE_BASE',
    );
    // And a concurrent correction returns a conflict, and the correction links the prior version
    await refused(
      () =>
        w.wl.assess(
          {
            ...base,
            criteria_version: 2,
            assessment_id: first.assessment_id,
            expected_version: 4,
            intent_id: intent(),
          },
          actor(HOD),
        ),
      409,
      'PERFORMANCE.ASSESSMENT.STALE_VERSION',
    );
    await refused(
      () =>
        w.wl.assess(
          {
            ...base,
            criteria_version: 2,
            expected_version: 1,
            intent_id: intent(),
          },
          actor(HOD),
        ),
      400,
      'PERFORMANCE.ASSESSMENT.ID_REQUIRED',
    );
    const corrected = await w.wl.assess(
      {
        ...base,
        criteria_version: 2,
        assessment_id: first.assessment_id,
        expected_version: 1,
        corrects_version: 1,
        reasons: 'Corrected',
        intent_id: intent(),
      },
      actor(HOD),
    );
    expect(corrected.version).toBe(2);
    expect(w.rows('performance_assessment_versions')[1]).toMatchObject({
      version: 2,
      corrects_version: 1,
      criteria_version_id: expect.any(String),
    });
    // And no rating, absence, health datum or model commits a pay, promotion, discipline or termination effect
    expect(corrected.effects).toEqual({
      pay: null,
      promotion: null,
      discipline: null,
      termination: null,
    });
    expect(new Set(w.db.writes)).not.toContain('payroll_time_inputs');
  });
});

describe('graph-work-and-leave acceptance (supporting scenarios)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('keeps the whole family absent while the server flag is off or unavailable', async () => {
    const w = world();
    w.flags.isEnabled.mockResolvedValue(false);
    await refused(
      () => w.wl.history(S1, {}, actor(ADMIN)),
      404,
      'RELEASE.OPERATION.DISABLED',
    );
    await refused(
      () =>
        w.leave.policy(
          {
            organization_id: O1,
            expected_version: 0,
            effective_from: '2026-01-01',
            leave_types: [
              { code: 'annual', label: 'A', half_days_allowed: false },
            ],
            authority_ref: 'S',
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      404,
      'RELEASE.OPERATION.DISABLED',
    );
    w.flags.isEnabled.mockRejectedValue(new Error('flag store down'));
    await refused(
      () => w.hod.timesheet(randomUUID(), actor(ADMIN)),
      503,
      'RELEASE.AUTHORITY.UNAVAILABLE',
    );
    expect(w.db.writes).toEqual([]);
  });

  it('serialises 50 parallel decisions against one 5-day balance on the ledger', async () => {
    const w = world();
    await w.leave.policy(
      {
        organization_id: O1,
        expected_version: 0,
        effective_from: '2026-01-01',
        leave_types: [{ code: 'annual', label: 'A', half_days_allowed: false }],
        authority_ref: 'S',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    await w.leave.entry(
      S1,
      {
        leave_type: 'annual',
        entry_type: 'ACCRUAL',
        days: '5',
        effective_on: '2026-01-01',
        reason: 'five',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const ids: string[] = [];
    for (let i = 0; i < 50; i += 1) {
      const day = String(1 + (i % 28)).padStart(2, '0');
      const month = String(1 + Math.floor(i / 28)).padStart(2, '0');
      const r = await w.leave.createRequest(
        {
          tenant_id: T,
          intent_id: intent(),
          staff_id: S1,
          leave_type: 'annual',
          start_date: `2027-${month}-${day}T00:00:00Z`,
          end_date: `2027-${month}-${day}T00:00:00Z`,
          total_days: 1,
          reason: 'race',
        },
        actor(U1),
      );
      ids.push(String(r.id));
    }
    const deciders = [HOD, ADMIN, HQ];
    const results = await Promise.allSettled(
      ids.map((id, i) =>
        w.leave.decide(
          id,
          { expected_version: 1, decision: 'APPROVED', intent_id: intent() },
          actor(deciders[i % 3]),
        ),
      ),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(5);
    expect(
      results.filter(
        (r) =>
          r.status === 'rejected' &&
          (r.reason as { code: string }).code === 'LEAVE.BALANCE.INSUFFICIENT',
      ),
    ).toHaveLength(45);
    const sum = w
      .rows('leave_balance_ledger')
      .reduce((s, e) => s + (e.days as Dec).n, 0);
    expect(sum).toBe(0);
    expect(
      w.rows('leave_balance_ledger').filter((e) => e.entry_type === 'DEBIT'),
    ).toHaveLength(5);
    expect(
      w.rows('staff_leave_requests').filter((r) => r.status === 'pending'),
    ).toHaveLength(45);
  });

  it('plans a decision from the policy with the same arithmetic the ledger uses', () => {
    expect(
      planLeaveDecision({
        decision: 'APPROVED',
        requested_days: '1.00',
        balance_days: '1.00',
        half_days_allowed: false,
        requester_user_id: 'a',
        decider_user_id: 'b',
        cutoff_passed: false,
      }).ledger_entry,
    ).toEqual({ entry_type: 'DEBIT', days: '-1.00' });
  });
});
