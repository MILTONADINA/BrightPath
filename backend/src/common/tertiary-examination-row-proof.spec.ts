import { ValidationPipe } from '@nestjs/common';
import * as policy from './graph-tertiary-examination-policy-helper';
import { REQUIRED_VENUE_EVIDENCE } from '../university/university-exam-venue-safety.helper';
import { UniversityExamDecisionsService } from '../university/university-exam-decisions.service';
import { RecordRegistrationDecisionDto } from '../university/dto/university-exam-decision.dto';
import { RESTRICTION_SCOPE } from '../university/university-exam-eligibility.helper';
import { examClockFor } from '../university/university-exam-clock.helper';
import type { PrismaService } from '../prisma/prisma.service';

/** Focused policy proofs, not database, admission or whole-row conformance. */
describe('tertiary examination requirement policy proofs', () => {
  it('BP-BLUEPRINT-0558-001 FR-001 never borrows written approval for another mode', () => {
    const approvals = [
      { exam_mode: 'written', status: 'approved', activation_version: 1 },
    ];
    expect(policy.examModeEnabled('written', approvals).allowed).toBe(true);
    for (const mode of [
      'oral',
      'practical',
      'competency',
      'external',
      'digital',
    ]) {
      expect(policy.examModeEnabled(mode, approvals).allowed).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0559-001 FR-002 rejects provenance names absent from the relation columns', () => {
    const relation: policy.ExamRelationDescriptor = {
      relation: 'exam_components',
      columns: ['tenant_id', 'organization_id', 'component_id', 'version'],
      references: [
        {
          target: 'assessment',
          columns: ['tenant_id', 'organization_id', 'component_id'],
        },
      ],
      uniques: [['tenant_id', 'organization_id', 'component_id']],
      versionColumn: 'version',
    };
    expect(policy.examSchemaScopeSafe([relation])).toEqual({
      safe: true,
      violations: [],
    });
    expect(
      policy.examSchemaScopeSafe([
        { ...relation, versionColumn: 'nonexistent_version' },
      ]),
    ).toMatchObject({
      safe: false,
      violations: [
        expect.objectContaining({ kind: 'MISSING_VERSION_PROVENANCE' }),
      ],
    });
    const invalid = policy.examSchemaScopeSafe([
      {
        ...relation,
        references: [
          { target: 'assessment', columns: ['tenant_id', 'component_id'] },
        ],
        registrationDeadlineFrom: 'created_at',
      },
    ]);
    expect(invalid.safe).toBe(false);
    expect(invalid.violations.map((v) => v.kind)).toEqual([
      'TENANT_ONLY_FOREIGN_KEY',
      'CREATED_AT_DEADLINE',
    ]);
  });

  it('BP-BLUEPRINT-0560-001 FR-003 keeps drafts closed and evaluates half-open instants across timezone changes', () => {
    const window = {
      status: 'published',
      window_opens_at: new Date('2026-03-08T06:00:00Z'),
      window_closes_at: new Date('2026-03-08T08:00:00Z'),
      window_start_inclusive: true,
      window_end_inclusive: false,
    };
    for (const timezone of ['America/New_York', 'Africa/Nairobi']) {
      expect(
        policy.registrationWindowState(
          window,
          new Date('2026-03-08T05:59:59Z'),
          timezone,
        ).allowed,
      ).toBe(false);
      expect(
        policy.registrationWindowState(window, window.window_opens_at, timezone)
          .allowed,
      ).toBe(true);
      expect(
        policy.registrationWindowState(
          window,
          new Date('2026-03-08T07:59:59Z'),
          timezone,
        ).allowed,
      ).toBe(true);
      expect(
        policy.registrationWindowState(
          window,
          window.window_closes_at,
          timezone,
        ).allowed,
      ).toBe(false);
      expect(
        policy.registrationWindowState(
          { ...window, status: 'draft' },
          window.window_opens_at,
          timezone,
        ).allowed,
      ).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0561-001 FR-004 refuses registration approval without current decision policy', () => {
    expect(
      policy.registrationTransitionAllowed('pending', 'approved', null).allowed,
    ).toBe(false);
    const configured = { configured: true };
    for (const target of ['approved', 'denied', 'cancelled', 'expired']) {
      expect(
        policy.registrationTransitionAllowed('pending', target, configured)
          .allowed,
      ).toBe(true);
    }
    expect(
      policy.registrationTransitionAllowed('approved', 'corrected', configured)
        .allowed,
    ).toBe(true);
    expect(
      policy.registrationTransitionAllowed('corrected', 'approved', configured)
        .allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0562-001 FR-006 replays only the original identity and preserves later attempts', () => {
    const original = {
      intent_id: 'original',
      registration_id: 'r1',
      attempt_kind: 'supplementary',
      attempt_no: 2,
    };
    const history = [original];
    const request = { ...original, registration_status: 'approved' };
    expect(policy.attemptIdentity(request, history)).toEqual({
      outcome: 'replay',
      attempt_no: 2,
    });
    expect(
      policy.attemptIdentity({ ...request, registration_id: 'r2' }, history)
        .outcome,
    ).toBe('intent_conflict');
    expect(
      policy.attemptIdentity(
        { ...request, intent_id: 'later', attempt_kind: 'retake' },
        history,
      ),
    ).toEqual({ outcome: 'new_attempt', attempt_no: 3 });
    expect(history).toEqual([original]);
  });

  it('BP-BLUEPRINT-0563-001 FR-007 rejects stale timezone and inconsistent canonical intervals', () => {
    const entry = {
      course_offering_id: 'o1',
      exam_date: '2026-05-01',
      start_time: '09:00',
      end_time: '10:00',
      school_timezone: 'Africa/Nairobi',
      calendar_id: 'gregorian',
      start_instant: new Date('2026-05-01T06:00:00Z'),
      end_instant: new Date('2026-05-01T07:00:00Z'),
    };
    const offering = {
      id: 'o1',
      in_period_scope: true,
      current_timezone: 'Africa/Nairobi',
      duration_minutes: 60,
    };
    expect(policy.timetableConsistent(entry, offering).allowed).toBe(true);
    expect(
      policy.timetableConsistent(entry, {
        ...offering,
        current_timezone: 'Africa/Lagos',
      }).reason,
    ).toBe('STALE_REFERENCE');
    expect(
      policy.timetableConsistent(
        { ...entry, end_instant: new Date('2026-05-01T08:00:00Z') },
        offering,
      ).reason,
    ).toBe('INTERVAL_INCONSISTENT');
    expect(
      policy.timetableConsistent(entry, { ...offering, duration_minutes: 120 })
        .reason,
    ).toBe('DURATION_MISMATCH');
  });

  it('BP-BLUEPRINT-0564-001 FR-008 allows a distinct component but rejects duplicate identity', () => {
    const first = {
      intent_id: 'i1',
      exam_period_id: 'p1',
      course_offering_id: 'o1',
      component_key: 'paper-1',
    };
    expect(
      policy.componentIdentity(
        { ...first, intent_id: 'i2', component_key: 'paper-2' },
        [first],
      ).outcome,
    ).toBe('new');
    expect(policy.componentIdentity(first, [first]).outcome).toBe('replay');
    expect(
      policy.componentIdentity({ ...first, intent_id: 'i2' }, [first]).outcome,
    ).toBe('duplicate');
  });

  it('BP-BLUEPRINT-0565-001 FR-009 refuses positive capacity without current facility evidence', () => {
    const now = new Date('2026-05-01T06:00:00Z');
    const evidence = [...REQUIRED_VENUE_EVIDENCE].map((evidence_kind) => ({
      evidence_kind,
      valid_from: new Date('2026-01-01'),
      valid_until: new Date('2026-12-01'),
      withdrawn_at: null,
    }));
    const venue = { is_active: true, capacity: 10, evidence };
    expect(policy.venueSchedulable(venue, now).allowed).toBe(true);
    expect(
      policy.venueSchedulable({ ...venue, evidence: [] }, now).allowed,
    ).toBe(false);
    expect(
      policy.venueSchedulable(
        {
          ...venue,
          evidence: evidence.map((e) => ({
            ...e,
            valid_until: new Date('2026-04-30'),
          })),
        },
        now,
      ).allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0566-001 FR-010 refuses both occupied seats and already seated candidates', () => {
    const seat = {
      timetable_id: 't1',
      registration_id: 'r1',
      seat_number: 1,
      intent_id: 'i1',
    };
    expect(
      policy.seatReservationAllowed({ ...seat, capacity: 2 }, []).allowed,
    ).toBe(true);
    expect(
      policy.seatReservationAllowed(
        { ...seat, capacity: 2, intent_id: 'i2', registration_id: 'r2' },
        [seat],
      ).reason,
    ).toBe('SEAT_TAKEN');
    expect(
      policy.seatReservationAllowed(
        { ...seat, capacity: 2, intent_id: 'i2', seat_number: 2 },
        [seat],
      ).reason,
    ).toBe('CANDIDATE_ALREADY_SEATED');
    // Matching aggregate counts do not hide overlapping learner seats, and
    // capacity is enforced exactly.
    expect(
      policy.seatReservationAllowed(
        { ...seat, capacity: 2, seat_number: 3 },
        [],
      ).reason,
    ).toBe('SEAT_OUTSIDE_CAPACITY');
    expect(
      policy.seatReservationAllowed({ ...seat, capacity: null }, []).reason,
    ).toBe('SEAT_OUTSIDE_CAPACITY');
    const slot = [
      { ...seat, registration_id: 'r1', seat_number: 1, intent_id: 'i1' },
      { ...seat, registration_id: 'r2', seat_number: 5, intent_id: 'i2' },
    ];
    expect(
      policy.seatReservationAllowed(
        {
          ...seat,
          capacity: 2,
          registration_id: 'r3',
          seat_number: 2,
          intent_id: 'i3',
        },
        slot,
      ),
    ).toMatchObject({ allowed: false, reason: 'OVER_CAPACITY' });
    expect(
      policy.seatReservationAllowed(
        {
          ...seat,
          capacity: 2,
          registration_id: 'r3',
          seat_number: 1,
          intent_id: 'i3',
        },
        slot,
      ).reason,
    ).toBe('SEAT_TAKEN');
  });

  it('BP-BLUEPRINT-0567-001 FR-011 refuses replacement on expired authority or missing acknowledgment', () => {
    const authority = {
      staff_authority_current: true,
      expected_version: 1,
      current_version: 1,
      policy_configured: true,
      acknowledgment_required: true,
      acknowledged: true,
    };
    expect(
      policy.invigilatorTransitionAllowed('confirmed', 'replaced', authority)
        .allowed,
    ).toBe(true);
    expect(
      policy.invigilatorTransitionAllowed('confirmed', 'replaced', {
        ...authority,
        staff_authority_current: false,
      }).reason,
    ).toBe('AUTHORITY_EXPIRED');
    expect(
      policy.invigilatorTransitionAllowed('confirmed', 'replaced', {
        ...authority,
        acknowledged: false,
      }).reason,
    ).toBe('ACKNOWLEDGMENT_MISSING');
    expect(
      policy.invigilatorTransitionAllowed('confirmed', 'replaced', {
        ...authority,
        current_version: 2,
      }).reason,
    ).toBe('VERSION_CONFLICT');
  });

  it('BP-BLUEPRINT-0568-001 FR-012 distinguishes rollback from authoritative commit with response loss', () => {
    expect(
      policy.publicationOutcome({ committed: false }, { status: 'outage' }),
    ).toMatchObject({
      publication: 'none',
      dispatchable: false,
      delivery: 'none',
    });
    expect(
      policy.publicationOutcome(
        { committed: true, version_id: 'v1', replay: true },
        { status: 'response_lost' },
      ),
    ).toMatchObject({
      publication: 'authoritative',
      delivery: 'indeterminate',
      republish: false,
    });
    // A retry of a committed publication is authoritative once, never
    // republished, and a failed provider changes neither publication nor
    // dispatchability; an uncommitted (conflicting) attempt has no effect.
    for (const status of ['failed', 'outage', 'not_attempted'] as const) {
      expect(
        policy.publicationOutcome(
          { committed: true, version_id: 'v1', replay: true },
          { status },
        ),
      ).toMatchObject({
        publication: 'authoritative',
        dispatchable: true,
        delivery: 'pending',
        republish: false,
        notification_proves_publication: false,
      });
    }
    expect(
      policy.publicationOutcome(
        { committed: true, version_id: null },
        { status: 'delivered' },
      ),
    ).toMatchObject({ publication: 'none', dispatchable: false });
  });

  it('BP-BLUEPRINT-0569-001 FR-013 refuses unapproved or wrong-recipient slips without payment effects', () => {
    const registration = { id: 'r1', status: 'approved', student_id: 's1' };
    const recipient = { student_id: 's1', registration_id: 'r1' };
    expect(policy.slipIssuable(registration, recipient)).toMatchObject({
      allowed: true,
      proves_payment: false,
      settlement_effect: 'none',
    });
    expect(
      policy.slipIssuable({ ...registration, status: 'pending' }, recipient)
        .allowed,
    ).toBe(false);
    expect(
      policy.slipIssuable(registration, { ...recipient, student_id: 's2' })
        .allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0570-001 FR-014 rejects implicit debt and attendance bars rather than inventing eligibility', () => {
    for (const rule of ['debt_bar', 'attendance_75_percent', 'good_standing']) {
      expect(policy.restrictionAllowed({ rule_refs: [rule] }).reason).toBe(
        'IMPLICIT_RULE_DENIED',
      );
    }
    expect(policy.restrictionAllowed(null).reason).toBe('POLICY_MISSING');
    const restriction = {
      scope: RESTRICTION_SCOPE,
      notice_text: 'Notice given',
      approval_ref: 'appr-1',
    };
    const good = policy.restrictionAllowed({ rule_refs: [], restriction });
    for (const [patch, reason] of [
      [{ scope: 'academic_eligibility' }, 'SCOPE_NOT_LEAST_IMPACT'],
      [{ notice_text: null }, 'NOTICE_MISSING'],
      [{ notice_text: '  ' }, 'NOTICE_MISSING'],
      [{ approval_ref: null }, 'APPROVAL_MISSING'],
    ] as const) {
      expect(
        policy.restrictionAllowed({
          rule_refs: [],
          restriction: { ...restriction, ...patch },
        }),
      ).toMatchObject({ allowed: false, reason, appeal_path: null });
    }
    expect(good).toMatchObject({
      allowed: true,
      reason: 'RESTRICTION_ALLOWED',
      appeal_path: 'under_appeal',
    });
  });

  it('BP-BLUEPRINT-0571-001 FR-015 requires human review and rejects changed planning inputs', () => {
    const proposal = {
      status: 'proposed',
      input_digest: 'd1',
      current_digest: 'd1',
      inputs: { capacity: 1, candidateIds: ['r1'], staffIds: ['staff1'] },
      invigilators_required: 1,
    };
    const human = { kind: 'human' as const, authorised: true };
    expect(policy.planPublishable(proposal, human)).toMatchObject({
      allowed: true,
      proposal_confers_authority: false,
    });
    expect(
      policy.planPublishable(proposal, { kind: 'planner', authorised: true })
        .reason,
    ).toBe('HUMAN_REVIEW_REQUIRED');
    expect(
      policy.planPublishable({ ...proposal, current_digest: 'd2' }, human)
        .reason,
    ).toBe('STALE_REFERENCE');
    // Atomic publication cannot over-allocate: a plan beyond capacity or
    // without enough staff is refused, and a plan no longer 'proposed'
    // (already published or superseded by a concurrent publication) is a
    // typed conflict, leaving the prior version untouched.
    expect(
      policy.planPublishable(
        {
          ...proposal,
          inputs: { capacity: 1, candidateIds: ['r1', 'r2'], staffIds: ['s1'] },
        },
        human,
      ),
    ).toMatchObject({ allowed: false, proposal_confers_authority: false });
    expect(
      policy.planPublishable({ ...proposal, invigilators_required: 2 }, human)
        .allowed,
    ).toBe(false);
    for (const status of ['published', 'superseded', 'withdrawn']) {
      expect(
        policy.planPublishable({ ...proposal, status }, human).reason,
      ).toBe('STATE_CONFLICT');
    }
    expect(
      policy.planPublishable(proposal, { kind: 'human', authorised: false })
        .reason,
    ).toBe('NOT_AUTHORISED');
    // Invigilators and schedulers see only the minimum operational projection.
    const seat = { registration_id: 'r1', seat_number: 4 };
    const latest = {
      decision_status: 'approved',
      operational_adjustments: ['extra_time'],
      decision_version: 2,
    };
    const projected = policy.accommodationProjection(
      { seat, latest },
      { kind: 'invigilator', capability: true },
    );
    expect(projected).toMatchObject({
      registration_id: 'r1',
      seat_number: 4,
      status: 'approved',
      decision_version: 2,
    });
    expect(Object.keys(projected ?? {}).sort()).toEqual([
      'decision_version',
      'operational_adjustments',
      'registration_id',
      'seat_number',
      'status',
    ]);
    expect(
      policy.accommodationProjection(
        { seat, latest },
        { kind: 'exam_office', capability: true },
      ),
    ).toBeNull();
    expect(
      policy.accommodationProjection(
        { seat, latest },
        { kind: 'invigilator', capability: false },
      ),
    ).toBeNull();
  });

  it('BP-BLUEPRINT-0561-001 FR-004 decision writes only status and an append-only decision, never payment or diagnosis', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const create = jest.fn().mockImplementation(({ data }) => data);
    const prisma = {
      university_exam_registration_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
      university_exam_registrations: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'r1',
          tenant_id: 't1',
          status: 'registered',
        }),
        updateMany,
      },
      $transaction: jest.fn((cb) =>
        cb({
          university_exam_registrations: { updateMany },
          university_exam_registration_decisions: { create },
        }),
      ),
    } as unknown as PrismaService;
    const service = new UniversityExamDecisionsService(prisma);
    const context = {
      tenantId: 't1',
      userId: 'u1',
      organizationScope: { tenantWide: true },
    } as never;
    const dto = {
      to_status: 'approved',
      reason: ' ok ',
      intent_id: '11111111-1111-4111-8111-111111111111',
    } as RecordRegistrationDecisionDto;
    await service.recordDecision(context, 'r1', dto);
    expect(Object.keys(updateMany.mock.calls[0][0].data)).toEqual(['status']);
    expect(Object.keys(create.mock.calls[0][0].data).sort()).toEqual(
      [
        'actor_user_id',
        'from_status',
        'intent_id',
        'reason',
        'registration_id',
        'tenant_id',
        'to_status',
      ].sort(),
    );
    // The wire contract rejects a payment flag or a clinical diagnosis.
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    for (const extra of [{ payment_status: 'paid' }, { diagnosis: 'asthma' }]) {
      await expect(
        pipe.transform(
          { ...dto, ...extra },
          { type: 'body', metatype: RecordRegistrationDecisionDto },
        ),
      ).rejects.toBeDefined();
    }
    // A decided registration cannot be re-approved directly.
    expect(
      policy.registrationTransitionAllowed('denied', 'approved', {
        configured: true,
      }).allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0561-001 FR-005 clock provenance is server-derived from the tenant timezone and a bad zone is refused', async () => {
    const instant = new Date('2026-05-01T22:30:00Z');
    const prismaFor = (timezone: string, found = true) =>
      ({
        tenants: {
          findFirst: jest.fn().mockResolvedValue(found ? { timezone } : null),
        },
      }) as unknown as PrismaService;
    const nairobi = await examClockFor(
      prismaFor('Africa/Nairobi'),
      't1',
      instant,
    );
    expect(nairobi).toMatchObject({
      registered_instant: instant,
      clock_timezone: 'Africa/Nairobi',
      calendar_id: 'gregorian',
      clock_source: 'server_utc',
    });
    expect(nairobi.registered_local_time.toISOString()).toBe(
      '2026-05-02T01:30:00.000Z',
    );
    const lagos = await examClockFor(prismaFor('Africa/Lagos'), 't1', instant);
    expect(lagos.registered_local_time.toISOString()).toBe(
      '2026-05-01T23:30:00.000Z',
    );
    await expect(
      examClockFor(prismaFor('Not/AZone'), 't1', instant),
    ).rejects.toThrow('timezone');
    await expect(
      examClockFor(prismaFor('x', false), 't1', instant),
    ).rejects.toThrow('Tenant not found');
    // The lookup is tenant-scoped and a caller/row-supplied clock source,
    // timezone or calendar never overrides the server-derived provenance.
    const hostile = {
      findFirst: jest.fn().mockResolvedValue({
        timezone: 'Africa/Nairobi',
        clock_source: 'client_device',
        calendar_id: 'hijri',
      }),
    };
    const derived = await examClockFor(
      { tenants: hostile } as unknown as PrismaService,
      't1',
      instant,
    );
    expect(hostile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 't1' } }),
    );
    expect(derived.clock_source).toBe('server_utc');
    expect(derived.calendar_id).toBe('gregorian');
    const entry = {
      course_offering_id: 'o1',
      exam_date: '2026-05-01',
      start_time: '09:00',
      end_time: '10:00',
      school_timezone: 'Africa/Nairobi',
      calendar_id: 'gregorian',
      start_instant: new Date('2026-05-01T06:00:00Z'),
      end_instant: new Date('2026-05-01T07:00:00Z'),
    };
    const offering = {
      id: 'o1',
      in_period_scope: true,
      current_timezone: 'Africa/Nairobi',
    };
    expect(policy.timetableConsistent(entry, offering).allowed).toBe(true);
    // Substituted offering, period scope, timezone, calendar or instants.
    expect(
      policy.timetableConsistent(entry, { ...offering, id: 'o2' }).reason,
    ).toBe('OFFERING_MISMATCH');
    expect(
      policy.timetableConsistent(entry, { ...offering, in_period_scope: false })
        .reason,
    ).toBe('OFFERING_SCOPE_MISMATCH');
    expect(
      policy.timetableConsistent(entry, {
        ...offering,
        current_timezone: 'Africa/Lagos',
      }).reason,
    ).toBe('STALE_REFERENCE');
    expect(
      policy.timetableConsistent({ ...entry, calendar_id: 'hijri' }, offering)
        .reason,
    ).toBe('STALE_REFERENCE');
    expect(
      policy.timetableConsistent(
        { ...entry, start_instant: new Date('2026-05-01T07:00:00Z') },
        offering,
      ).reason,
    ).toBe('INTERVAL_INCONSISTENT');
    // A relation missing tenant or leaf-school scope, or whose version
    // column is substituted, is an inconsistent aggregate.
    const scoped = policy.examSchemaScopeSafe([
      {
        relation: 'exam_x',
        columns: ['organization_id', 'v'],
        references: [],
        uniques: [],
        versionColumn: 'v',
      },
      {
        relation: 'exam_y',
        columns: ['tenant_id', 'v'],
        references: [],
        uniques: [],
        versionColumn: 'v',
      },
    ]);
    expect(scoped.safe).toBe(false);
    expect(scoped.violations.map((v) => v.relation)).toEqual([
      'exam_x',
      'exam_y',
    ]);
  });
});
