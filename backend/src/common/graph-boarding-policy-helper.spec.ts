import { ConflictException, HttpException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import {
  PHYSICAL_STATE,
  physicalStateOf,
} from '../boarding/boarding-physical-state.helper';
import { computeLeaveCustodyFingerprint } from '../boarding/boarding-custody-fingerprint.helper';
import { redactBoardingValue } from '../boarding/boarding-redaction.helper';
import { DORMITORY_DASHBOARD_NOTICE } from '../boarding/boarding-dormitory-dashboard.helper';
import { recordDeparture } from '../boarding/boarding-exeat-departure.helper';
import { recordHandover } from '../boarding/boarding-handover.helper';
import { RecordHandoverDto } from '../boarding/dto/boarding-handover.dto';
import { RecordDepartureDto } from '../boarding/dto/boarding.dto';
import {
  isLeaveDecisionReplay,
  leaveDecisionDigest,
} from '../boarding/boarding-leave-decision-intent.helper';
import { currentLeavePolicyVersion } from '../boarding/boarding-leave-policy.helper';
import { assertNotOriginalDecider } from '../boarding/boarding-leave-decision-version.helper';
import { DecideLeaveDto } from '../boarding/dto/boarding-leave-review.dto';
import { projectOccupancy } from '../boarding/boarding-occupancy.helper';
import { RecordOccupancyDto } from '../boarding/dto/boarding-occupancy.dto';
import {
  hasPlacementCapability,
  placementCapabilityRequired,
} from '../boarding/boarding-placement-capability.helper';
import { assertPlacementReview } from '../boarding/boarding-placement-policy.helper';
import { PlaceLearnerDto } from '../boarding/dto/boarding-placement.dto';
import { recordExeatReturnTransition } from '../boarding/boarding-exeat-return.helper';
import {
  ROLL_CALL_STATUSES,
  SubmitRollCallDto,
} from '../boarding/dto/boarding-roll-call.dto';
import { hasLearnerWelfareCapability } from '../boarding/boarding-welfare-capability.helper';
import {
  RecordWelfareEventDto,
  WELFARE_EVENT_CATEGORIES,
} from '../boarding/dto/boarding-welfare.dto';

/**
 * BPA-BOARDING D2 policy rows (features/feature-06-boarding.md, graph task
 * PRODUCT-D2-BPA-BOARDING). Each case drives the boarding policy layer: the
 * pure decision helpers (physical state, custody digest, decision digest,
 * placement review, redaction), the closed DTO vocabularies under the global
 * whitelist validation, and the capability/transition predicates through a
 * minimal reader double. No role label is consulted anywhere.
 */

const TENANT = '10000000-0000-4000-8000-0000000b0a01';
const SCHOOL = '20000000-0000-4000-8000-0000000b0a02';
const OTHER_SCHOOL = '20000000-0000-4000-8000-0000000b0a03';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const LEARNER = '50000000-0000-4000-8000-0000000b0a04';
const LEAVE = '60000000-0000-4000-8000-0000000b0a05';
const DORM = '70000000-0000-4000-8000-0000000b0a06';
const ACTOR = '30000000-0000-4000-8000-0000000b0a07';
const APPROVER = '30000000-0000-4000-8000-0000000b0a08';
const INTENT = '90000000-0000-4000-8000-0000000b0a09';
const AUTH = '80000000-0000-4000-8000-0000000b0a10';

type Row = Record<string, unknown>;

/** Errors of one DTO under the production ValidationPipe options. */
function dtoErrors<T extends object>(cls: new () => T, body: Row): string[] {
  return validateSync(plainToInstance(cls, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).map((e) => e.property);
}

async function refusalCode(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpException);
  const body = (error as HttpException).getResponse();
  return typeof body === 'object' ? (body as Row).code : body;
}

function guardianLinks(custody: string) {
  return {
    student_guardians: {
      findMany: jest.fn(async () => [
        {
          id: 'link-1',
          guardian_id: 'guardian-1',
          relationship: 'mother',
          can_pickup: true,
          custody_rights: custody,
        },
      ]),
    },
  };
}

/** A transaction double whose `$transaction` hands the same reader back. */
function txDouble(tables: Row) {
  const tx: Row = {
    $queryRaw: jest.fn(async () => [{ id: LEARNER }]),
    ...tables,
  };
  tx.$transaction = jest.fn(async (fn: (t: unknown) => unknown) => fn(tx));
  return tx as unknown as PrismaService &
    Record<string, Record<string, jest.Mock>>;
}

describe('BPA-BOARDING D2', () => {
  it('BP-BOARDING-CUSTODY-AC-001: Boarding custody control: approve leave without marking departure/return', async () => {
    // An approved leave writes no observation, so the learner's state stays NOT_RECORDED.
    expect(physicalStateOf(null)).toBe(PHYSICAL_STATE.NOT_RECORDED);
    expect(physicalStateOf(undefined)).toBe(PHYSICAL_STATE.NOT_RECORDED);
    expect(physicalStateOf({ state: PHYSICAL_STATE.PRESENT })).toBe(
      PHYSICAL_STATE.PRESENT,
    );

    // The custody digest the handover recheck compares changes with custody itself.
    const full = await computeLeaveCustodyFingerprint(
      guardianLinks('full') as never,
      TENANT,
      LEARNER,
      SCOPE,
    );
    const again = await computeLeaveCustodyFingerprint(
      guardianLinks('full') as never,
      TENANT,
      LEARNER,
      SCOPE,
    );
    const changed = await computeLeaveCustodyFingerprint(
      guardianLinks('supervised') as never,
      TENANT,
      LEARNER,
      SCOPE,
    );
    expect(full).toMatch(/^[0-9a-f]{64}$/);
    expect(again).toBe(full);
    expect(changed).not.toBe(full);

    // A dashboard-like payload loses every welfare/clinical key and contact data.
    const redacted = redactBoardingValue({
      dormitory: 'Hall A',
      counts: { placements: 3, leave_not_returned: 1 },
      welfare_note: 'grief support',
      clinical_flag: 'asthma',
      health: { allergy: 'nuts' },
      counselling_status: 'open',
      conduct_incident: 'fight',
      guardian_phone: '+254712345678',
      note: 'call +254712345678',
    });
    expect(redacted).toEqual({
      dormitory: 'Hall A',
      counts: { placements: 3, leave_not_returned: 1 },
      note: expect.not.stringContaining('712345678'),
    });
    expect(DORMITORY_DASHBOARD_NOTICE).toBe(
      'App supports, does not replace, physical safeguarding procedure.',
    );
  });

  it('BP-BOARDING-DEPART-AC-001: Departure: approved leave does not mean the learner departed', async () => {
    // A departure is its own record: time and recipient evidence are required.
    expect(
      dtoErrors(RecordDepartureDto, {
        intent_id: INTENT,
        leave_id: LEAVE,
      }).sort(),
    ).toEqual(
      ['departed_at', 'recipient_name', 'recipient_relationship'].sort(),
    );
    expect(
      dtoErrors(RecordDepartureDto, {
        intent_id: INTENT,
        leave_id: LEAVE,
        departed_at: '2026-03-20T08:05:00Z',
        recipient_name: 'Mary Adina',
        recipient_relationship: 'mother',
      }),
    ).toEqual([]);

    const approvedAt = new Date('2026-03-20T08:00:00Z');
    const custody = await computeLeaveCustodyFingerprint(
      guardianLinks('full') as never,
      TENANT,
      LEARNER,
      SCOPE,
    );
    const make = (status: string) =>
      txDouble({
        ...guardianLinks('full'),
        exeat_requests: {
          findFirst: jest.fn(async () => ({
            student_id: LEARNER,
            status,
            approved_at: status === 'pending' ? null : approvedAt,
            custody_fingerprint: custody,
          })),
          updateMany: jest.fn(async () => ({ count: 1 })),
        },
        boarding_departures: {
          findFirst: jest.fn(async () => null),
          create: jest.fn(async ({ data }: { data: Row }) => ({
            id: 'dep-1',
            ...data,
          })),
        },
        students: {
          findFirst: jest.fn(async () => ({ organization_id: SCHOOL })),
        },
      });
    const input = (departedAt: string) => ({
      intent_id: INTENT,
      departed_at: departedAt,
      recipient_name: 'Mary Adina',
      recipient_relationship: 'mother',
    });

    // Not approved, or a time before the approval: no transition.
    const pending = make('pending');
    expect(
      await refusalCode(
        recordDeparture(
          pending,
          LEAVE,
          TENANT,
          ACTOR,
          input('2026-03-20T08:05:00Z'),
          SCOPE,
        ),
      ),
    ).toBe('TRANSITION_OUT_OF_ORDER');
    const early = make('approved');
    expect(
      await refusalCode(
        recordDeparture(
          early,
          LEAVE,
          TENANT,
          ACTOR,
          input('2026-03-20T07:59:00Z'),
          SCOPE,
        ),
      ),
    ).toBe('TRANSITION_OUT_OF_ORDER');
    expect(early.exeat_requests.updateMany).not.toHaveBeenCalled();
    expect(early.boarding_departures.create).not.toHaveBeenCalled();

    // Only an observed departure moves the leave, under the current scope.
    const ok = make('approved');
    const row = await recordDeparture(
      ok,
      LEAVE,
      TENANT,
      ACTOR,
      input('2026-03-20T08:05:00Z'),
      SCOPE,
    );
    expect(ok.exeat_requests.updateMany).toHaveBeenCalledWith({
      where: {
        id: LEAVE,
        tenant_id: TENANT,
        status: 'approved',
        students: {
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL] },
          deleted_at: null,
        },
      },
      data: {
        status: 'departed',
        sign_out_time: new Date('2026-03-20T08:05:00Z'),
        sign_out_by: ACTOR,
      },
    });
    expect(row).toMatchObject({
      departed_at: new Date('2026-03-20T08:05:00Z'),
      recipient_name: 'Mary Adina',
      recipient_relationship: 'mother',
      recorded_by: ACTOR,
      organization_id: SCHOOL,
    });
  });

  it('BP-BOARDING-HANDOVER-AC-001: Handover: a leave approval, guardian label or contact number alone cannot authorize handover', async () => {
    // The handover names an explicit authorization: no guardian label or number is a field.
    const base = {
      intent_id: INTENT,
      leave_id: LEAVE,
      handed_over_at: '2026-03-20T08:10:00Z',
      evidence_ref: 'gate-log-1',
    };
    expect(
      dtoErrors(RecordHandoverDto, {
        ...base,
        guardian_label: 'mother',
        contact_number: '+254712345678',
      }).sort(),
    ).toEqual(
      ['contact_number', 'guardian_label', 'recipient_authorization_id'].sort(),
    );
    expect(
      dtoErrors(RecordHandoverDto, {
        ...base,
        recipient_authorization_id: '+254712345678',
      }),
    ).toEqual(['recipient_authorization_id']);
    expect(
      dtoErrors(RecordHandoverDto, {
        ...base,
        recipient_authorization_id: AUTH,
      }),
    ).toEqual([]);

    const custody = await computeLeaveCustodyFingerprint(
      guardianLinks('full') as never,
      TENANT,
      LEARNER,
      SCOPE,
    );
    const make = (auth: Row | null) =>
      txDouble({
        ...guardianLinks('full'),
        exeat_requests: {
          findFirst: jest.fn(async () => ({
            student_id: LEARNER,
            approved_by: APPROVER,
            sign_out_by: ACTOR,
            custody_fingerprint: custody,
          })),
        },
        boarding_handovers: {
          findFirst: jest.fn(async () => null),
          create: jest.fn(async ({ data }: { data: Row }) => ({
            id: 'h-1',
            ...data,
          })),
        },
        boarding_recipient_authorizations: {
          findFirst: jest.fn(async () => auth),
        },
        students: {
          findFirst: jest.fn(async () => ({ organization_id: SCHOOL })),
        },
        audit_logs: { create: jest.fn(async () => ({})) },
      });
    const dto = { ...base, recipient_authorization_id: AUTH };

    // A leave approval alone: no authorization row for the learner.
    const none = make(null);
    expect(
      await refusalCode(
        recordHandover(none, LEAVE, TENANT, 'gate-1', dto, SCOPE),
      ),
    ).toBe('RECIPIENT_NOT_AUTHORIZED');
    expect(
      none.boarding_recipient_authorizations.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        id: AUTH,
        tenant_id: TENANT,
        student_id: LEARNER,
        organization_id: { in: [SCHOOL] },
      },
      select: { id: true, status: true, recipient_user_id: true },
    });
    // Disputed authority is the human safety procedure; revoked authority is refused.
    expect(
      await refusalCode(
        recordHandover(
          make({ id: AUTH, status: 'disputed', recipient_user_id: null }),
          LEAVE,
          TENANT,
          'gate-1',
          dto,
          SCOPE,
        ),
      ),
    ).toBe('DISPUTED');
    expect(
      await refusalCode(
        recordHandover(
          make({ id: AUTH, status: 'revoked', recipient_user_id: null }),
          LEAVE,
          TENANT,
          'gate-1',
          dto,
          SCOPE,
        ),
      ),
    ).toBe('RECIPIENT_NOT_AUTHORIZED');
    // The approver cannot be the recipient (separation of duties).
    expect(
      await refusalCode(
        recordHandover(
          make({ id: AUTH, status: 'active', recipient_user_id: APPROVER }),
          LEAVE,
          TENANT,
          'gate-1',
          dto,
          SCOPE,
        ),
      ),
    ).toBe('SEPARATION_OF_DUTIES');

    const ok = make({ id: AUTH, status: 'active', recipient_user_id: null });
    const row = await recordHandover(ok, LEAVE, TENANT, 'gate-1', dto, SCOPE);
    expect(row).toMatchObject({
      recipient_authorization_id: AUTH,
      evidence_ref: 'gate-log-1',
    });
    expect(
      Object.keys(row).filter((k) => /phone|contact|guardian/i.test(k)),
    ).toEqual([]);
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: Leave approval: a parent message or requested departure time cannot grant leave', async () => {
    // The decision is a human APPROVE/REJECT; a message or requested time is not a field.
    expect(
      dtoErrors(DecideLeaveDto, {
        decision: 'APPROVE',
        intent_id: INTENT,
        custody_snapshot_ref: 'a'.repeat(64),
        parent_message: 'Please release her at 8am',
        requested_departure_at: '2026-03-20T08:00:00Z',
      }).sort(),
    ).toEqual(['parent_message', 'requested_departure_at'].sort());
    expect(
      dtoErrors(DecideLeaveDto, {
        decision: 'GRANTED_BY_MESSAGE',
        intent_id: INTENT,
      }),
    ).toEqual(['decision']);
    // An approval must name the custody snapshot the human reviewed.
    expect(
      dtoErrors(DecideLeaveDto, { decision: 'APPROVE', intent_id: INTENT }),
    ).toEqual(['custody_snapshot_ref']);

    // The decision digest binds the custody snapshot the human reviewed and the reason.
    const effect = {
      actorId: APPROVER,
      leaveId: LEAVE,
      decision: 'APPROVE' as const,
      reason: null,
      custodySnapshotRef: 'custody-a',
    };
    const digest = leaveDecisionDigest(effect);
    expect(
      leaveDecisionDigest({ ...effect, custodySnapshotRef: 'custody-b' }),
    ).not.toBe(digest);
    expect(
      leaveDecisionDigest({
        ...effect,
        decision: 'REJECT',
        reason: 'No custody record',
      }),
    ).not.toBe(digest);
    const stored = {
      boarding_leave_decisions: {
        findFirst: jest.fn(async () => ({
          leave_id: LEAVE,
          effect_digest: digest,
        })),
      },
    };
    await expect(
      isLeaveDecisionReplay(stored as never, TENANT, LEAVE, INTENT, digest),
    ).resolves.toBe(true);
    await expect(
      isLeaveDecisionReplay(
        stored as never,
        TENANT,
        LEAVE,
        INTENT,
        leaveDecisionDigest({ ...effect, custodySnapshotRef: 'custody-b' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    // No configured policy: no default grants leave.
    const noPolicy = {
      students: {
        findFirst: jest.fn(async () => ({ organization_id: SCHOOL })),
      },
      boarding_leave_policy_versions: { findFirst: jest.fn(async () => null) },
    };
    expect(
      await refusalCode(
        currentLeavePolicyVersion(noPolicy as never, TENANT, LEARNER, SCOPE),
      ),
    ).toBe('POLICY_NOT_CONFIGURED');

    // After an appeal or correction the original decider cannot decide again.
    const appealed = {
      boarding_leave_decisions: {
        findFirst: jest.fn(async () => ({
          version: 2,
          kind: 'APPEAL',
          outcome: 'PENDING_REVIEW',
          decided_by: 'reviewer-1',
          prior_decided_by: APPROVER,
        })),
      },
    };
    expect(
      await refusalCode(
        assertNotOriginalDecider(appealed as never, TENANT, LEAVE, APPROVER),
      ),
    ).toBe('CONFLICTED_REVIEWER');
    await expect(
      assertNotOriginalDecider(appealed as never, TENANT, LEAVE, 'approver-2'),
    ).resolves.toBeUndefined();
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: Occupancy: a placement or granted leave cannot prove presence/absence', async () => {
    // Only PRESENT or ABSENT can be observed; a placement or a leave is not a state.
    expect(
      dtoErrors(RecordOccupancyDto, {
        intent_id: INTENT,
        learner_id: LEARNER,
        location: 'Hall A',
        physical_state: 'ON_LEAVE',
        observed_at: '2026-03-20T08:00:00Z',
      }),
    ).toEqual(['physical_state']);

    const observation = (state: string, at: string, uncertain: boolean) => ({
      student_id: LEARNER,
      location: 'Hall A',
      physical_state: state,
      observed_at: new Date(at),
      observed_by: ACTOR,
      uncertain,
    });
    const reader = (certain: Row[], contested: Row[]) =>
      ({
        boarding_occupancy_observations: {
          findMany: jest.fn(async ({ where }: { where: Row }) =>
            where.uncertain ? contested : certain,
          ),
        },
      }) as unknown as PrismaService;

    // A placed learner on granted leave with no observation is NOT_RECORDED.
    const none = await projectOccupancy(
      reader([], []),
      TENANT,
      [LEARNER],
      SCOPE,
    );
    expect(none.get(LEARNER)?.state).toBe(PHYSICAL_STATE.NOT_RECORDED);

    // A certain observation is the state; a newer contradictory one is uncertainty.
    const seen = await projectOccupancy(
      reader([observation('PRESENT', '2026-03-20T07:00:00Z', false)], []),
      TENANT,
      [LEARNER],
      SCOPE,
    );
    expect(seen.get(LEARNER)).toMatchObject({
      state: PHYSICAL_STATE.PRESENT,
      location: 'Hall A',
    });
    const contested = await projectOccupancy(
      reader(
        [observation('PRESENT', '2026-03-20T07:00:00Z', false)],
        [observation('ABSENT', '2026-03-20T07:00:00Z', true)],
      ),
      TENANT,
      [LEARNER],
      SCOPE,
    );
    expect(contested.get(LEARNER)).toMatchObject({
      state: PHYSICAL_STATE.NOT_RECORDED,
      location: null,
    });
    // An older uncertain row is superseded by a later certain observation.
    const superseded = await projectOccupancy(
      reader(
        [observation('PRESENT', '2026-03-20T09:00:00Z', false)],
        [observation('ABSENT', '2026-03-20T07:00:00Z', true)],
      ),
      TENANT,
      [LEARNER],
      SCOPE,
    );
    expect(superseded.get(LEARNER)?.state).toBe(PHYSICAL_STATE.PRESENT);
  });

  it('BP-BOARDING-PLACE-AC-001: Placement: a generic school role or availability count cannot assign a bed', async () => {
    // A bed is named explicitly; a count or a welfare note is not a placement field.
    expect(
      dtoErrors(PlaceLearnerDto, {
        learner_id: LEARNER,
        room_id: DORM,
        available_beds: 3,
        welfare_notes: 'grief support',
        start_date: '2026-01-15',
        reason: 'Year 9 boarding',
        intent_id: INTENT,
      }).sort(),
    ).toEqual(['available_beds', 'bed_number', 'welfare_notes'].sort());

    // The capability is a grant row for the dormitory's own school, never a role.
    const grants = {
      boarding_placement_assignments: {
        findFirst: jest.fn(async () => ({ id: 'g-1' })),
      },
    };
    await expect(
      hasPlacementCapability(
        grants as never,
        TENANT,
        ACTOR,
        DORM,
        SCHOOL,
        SCOPE,
      ),
    ).resolves.toBe(true);
    expect(
      grants.boarding_placement_assignments.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        dormitory_id: DORM,
        organization_id: SCHOOL,
        staff_user_id: ACTOR,
        capability: 'BOARDING_PLACE',
        revoked_at: null,
        granted_at: { lte: expect.any(Date) as Date },
        OR: [
          { effective_to: null },
          { effective_to: { gt: expect.any(Date) as Date } },
        ],
        endings: { none: { effective_at: { lte: expect.any(Date) as Date } } },
      },
      select: { id: true },
    });
    grants.boarding_placement_assignments.findFirst.mockClear();
    await expect(
      hasPlacementCapability(
        grants as never,
        TENANT,
        ACTOR,
        DORM,
        OTHER_SCHOOL,
        SCOPE,
      ),
    ).resolves.toBe(false);
    expect(
      grants.boarding_placement_assignments.findFirst,
    ).not.toHaveBeenCalled();
    const noGrant = {
      boarding_placement_assignments: { findFirst: jest.fn(async () => null) },
    };
    await expect(
      hasPlacementCapability(
        noGrant as never,
        TENANT,
        ACTOR,
        DORM,
        SCHOOL,
        SCOPE,
      ),
    ).resolves.toBe(false);
    expect(placementCapabilityRequired().getResponse()).toMatchObject({
      code: 'BOARDING_CAPABILITY_REQUIRED',
    });

    // A review-requiring policy refuses an unreviewed placement.
    const policy = {
      inclusive_placement_review: true,
      safeguarding_review_required: false,
    };
    expect(() => assertPlacementReview(policy, '  ')).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'SAFEGUARDING_REVIEW_REQUIRED',
        }),
      }),
    );
    expect(() =>
      assertPlacementReview(policy, 'Inclusive review done'),
    ).not.toThrow();
    expect(() =>
      assertPlacementReview(
        {
          inclusive_placement_review: false,
          safeguarding_review_required: false,
        },
        null,
      ),
    ).not.toThrow();
  });

  it('BP-BOARDING-RETURN-AC-001: Return: expected return time is not observed arrival', async () => {
    const leaveEnd = new Date('2026-03-22T18:00:00Z');
    const arrivedAt = '2026-03-22T20:30:00Z';
    const make = (request: Row) =>
      txDouble({
        exeat_requests: {
          findFirst: jest.fn(async () => request),
          updateMany: jest.fn(async () => ({ count: 1 })),
        },
        students: {
          findFirst: jest.fn(async () => ({ organization_id: SCHOOL })),
        },
        boarding_return_discrepancies: {
          findFirst: jest.fn(async () => null),
          create: jest.fn(async () => ({})),
        },
        boarding_occupancy_observations: { create: jest.fn(async () => ({})) },
      });
    const departed = {
      id: LEAVE,
      student_id: LEARNER,
      status: 'departed',
      sign_out_time: new Date('2026-03-20T08:05:00Z'),
      leave_end: leaveEnd,
      return_intent_id: null,
      return_intent_digest: null,
    };

    // The observed arrival, not the expected return time, is the sign-in.
    const db = make(departed);
    await recordExeatReturnTransition(
      db,
      LEAVE,
      TENANT,
      ACTOR,
      { intent_id: INTENT, arrived_at: arrivedAt },
      SCOPE,
    );
    const update = (db.exeat_requests.updateMany as jest.Mock).mock
      .calls[0][0] as {
      data: Row;
    };
    expect(update.data).toMatchObject({
      status: 'returned',
      sign_in_time: new Date(arrivedAt),
      sign_in_by: ACTOR,
      is_late_return: true,
      return_intent_id: INTENT,
    });
    expect(db.boarding_occupancy_observations.create).toHaveBeenCalledTimes(1);
    expect(
      (db.boarding_occupancy_observations.create as jest.Mock).mock.calls[0][0],
    ).toMatchObject({
      data: {
        physical_state: PHYSICAL_STATE.PRESENT,
        observed_at: new Date(arrivedAt),
        uncertain: false,
      },
    });

    // A replay of the same capture writes nothing more.
    const replay = make({
      ...departed,
      status: 'returned',
      return_intent_id: INTENT,
      return_intent_digest: (update.data as Row).return_intent_digest,
    });
    await recordExeatReturnTransition(
      replay,
      LEAVE,
      TENANT,
      ACTOR,
      { intent_id: INTENT, arrived_at: arrivedAt },
      SCOPE,
    );
    expect(replay.exeat_requests.updateMany).not.toHaveBeenCalled();
    expect(
      replay.boarding_occupancy_observations.create,
    ).not.toHaveBeenCalled();

    // A return with no departure stays a visible discrepancy, not an arrival.
    const notLeft = make({
      ...departed,
      status: 'approved',
      sign_out_time: null,
    });
    expect(
      await refusalCode(
        recordExeatReturnTransition(
          notLeft,
          LEAVE,
          TENANT,
          ACTOR,
          { intent_id: INTENT, arrived_at: arrivedAt },
          SCOPE,
        ),
      ),
    ).toBe('TRANSITION_OUT_OF_ORDER');
    expect(notLeft.boarding_return_discrepancies.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        kind: 'RETURN_WITHOUT_DEPARTURE',
        exeat_id: LEAVE,
        organization_id: SCHOOL,
      }),
    });
    expect(
      notLeft.boarding_occupancy_observations.create,
    ).not.toHaveBeenCalled();
  });

  it('BP-BOARDING-ROLL-CALL-AC-001: Roll call: unmarked learners never default to present or misconduct', () => {
    // The closed vocabulary has an explicit unmarked state and no conduct label.
    expect([...ROLL_CALL_STATUSES]).toEqual([
      'UNMARKED',
      'PRESENT_OBSERVED',
      'NOT_SEEN',
    ]);
    expect(
      ROLL_CALL_STATUSES.filter((s) =>
        /MISCONDUCT|ABSENT|AWOL|PRESENT$/.test(s),
      ),
    ).toEqual([]);

    const submit = (status: string, extra: Row = {}) =>
      dtoErrors(SubmitRollCallDto, {
        intent_id: INTENT,
        base_version: 1,
        entries: [{ learner_id: LEARNER, status }],
        ...extra,
      });
    expect(submit('UNMARKED')).toEqual([]);
    expect(submit('MISCONDUCT')).toEqual(['entries']);
    expect(submit('PRESENT')).toEqual(['entries']);
    // Every submission names the roster version it was taken from.
    expect(
      dtoErrors(SubmitRollCallDto, {
        intent_id: INTENT,
        entries: [{ learner_id: LEARNER, status: 'UNMARKED' }],
      }),
    ).toEqual(['base_version']);
    // The app remains supplemental to physical safeguarding procedures.
    expect(DORMITORY_DASHBOARD_NOTICE).toMatch(
      /supports, does not replace, physical safeguarding/,
    );
  });

  it('BP-BOARDING-WELFARE-AC-001: Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail', async () => {
    // Dashboard and error payloads drop health, conduct and counselling content.
    expect(
      redactBoardingValue({
        counts: { placements: 2 },
        health_summary: 'asthma',
        conduct_record: 'suspended',
        counselling_note: 'grief',
        welfare_detail: 'support plan',
        sick_bay: true,
      }),
    ).toEqual({ counts: { placements: 2 } });

    // Recording support carries no authority or escalation field.
    expect(
      dtoErrors(RecordWelfareEventDto, {
        intent_id: INTENT,
        learner_id: LEARNER,
        category: 'WELFARE_SUPPORT',
        detail: 'Settling-in support',
        grants_authority: true,
        disciplinary_action: 'detention',
        escalate_to: 'police',
      }).sort(),
    ).toEqual(
      ['disciplinary_action', 'escalate_to', 'grants_authority'].sort(),
    );
    expect([...WELFARE_EVENT_CATEGORIES]).toEqual([
      'WELFARE_SUPPORT',
      'COUNSELLING_SUPPORT',
      'HEALTH_SUPPORT',
    ]);
    expect(
      dtoErrors(RecordWelfareEventDto, {
        intent_id: INTENT,
        learner_id: LEARNER,
        category: 'DISCIPLINARY',
        detail: 'x',
      }),
    ).toEqual(['category']);

    // The purpose-limited audience is a welfare grant on the learner's placement dormitory.
    const reader = (placement: Row | null, grant: Row | null) => ({
      bed_allocations: { findFirst: jest.fn(async () => placement) },
      boarding_welfare_assignments: { findFirst: jest.fn(async () => grant) },
    });
    const granted = reader({ dormitory_id: DORM }, { id: 'w-1' });
    await expect(
      hasLearnerWelfareCapability(
        granted as never,
        TENANT,
        ACTOR,
        LEARNER,
        'WELFARE_READ',
        SCOPE,
      ),
    ).resolves.toBe(true);
    expect(granted.boarding_welfare_assignments.findFirst).toHaveBeenCalledWith(
      {
        where: {
          tenant_id: TENANT,
          dormitory_id: DORM,
          staff_user_id: ACTOR,
          capability: 'WELFARE_READ',
          revoked_at: null,
          granted_at: { lte: expect.any(Date) as Date },
          OR: [
            { effective_to: null },
            { effective_to: { gt: expect.any(Date) as Date } },
          ],
          endings: {
            none: { effective_at: { lte: expect.any(Date) as Date } },
          },
          organization_id: { in: [SCHOOL] },
        },
        select: { id: true },
      },
    );
    const unplaced = reader(null, { id: 'w-1' });
    await expect(
      hasLearnerWelfareCapability(
        unplaced as never,
        TENANT,
        ACTOR,
        LEARNER,
        'WELFARE_READ',
        SCOPE,
      ),
    ).resolves.toBe(false);
    expect(
      unplaced.boarding_welfare_assignments.findFirst,
    ).not.toHaveBeenCalled();
    await expect(
      hasLearnerWelfareCapability(
        reader({ dormitory_id: DORM }, null) as never,
        TENANT,
        ACTOR,
        LEARNER,
        'WELFARE_WRITE',
        SCOPE,
      ),
    ).resolves.toBe(false);
  });
});
