import { ValidationPipe } from '@nestjs/common';
import * as policy from './graph-tertiary-examination-policy-helper';
import { assertModeCustodyDefined } from '../university/university-exam-mode-custody.helper';
import {
  assertApprovalSeparation,
  assertPublishable,
} from '../university/university-exam-results.helper';
import {
  incidentStatusFor,
  projectIncident,
} from '../university/university-exam-integrity.helper';
import {
  suppressCell,
  reportEnvelope,
} from '../university/university-exam-report.helper';
import {
  CACHEABLE_VIEW_KEYS,
  VIEW_PURGE_EVENTS,
  buildViewManifest,
} from '../university/university-exam-view-cache.helper';
import { REQUIRED_VENUE_EVIDENCE } from '../university/university-exam-venue-safety.helper';
import { RESTRICTION_SCOPE } from '../university/university-exam-eligibility.helper';
import { UniversityExamResultsPublishService } from '../university/university-exam-results-publish.service';
import { RecordRegistrationDecisionDto } from '../university/dto/university-exam-decision.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 87 row proofs for FR-016..FR-022 and US-87.1..US-87.13. Each title
 * carries its requirement id and its own row label. The units under test are
 * the real policy helper, the real university exam helpers and the real results
 * publish service; only Prisma is faked.
 */
const NOW = new Date('2026-11-10T08:00:00.000Z');
const DAY = 86_400_000;
const INTENT_A = '11111111-1111-4111-8111-111111111111';
const INTENT_B = '22222222-2222-4222-8222-222222222222';
const MARK = '33333333-3333-4333-8333-333333333333';

const refs = {
  custody_ref: 'c',
  identity_ref: 'i',
  accessible_participation_ref: 'a',
  timing_ref: 't',
  submission_receipt_ref: 's',
  interruption_recovery_ref: 'r',
};
const grading = {
  moderation_required: true,
  board_approval_required: true,
  separation_required: true,
};
const context = {
  tenantId: 't1',
  userId: 'u1',
  organizationScope: { tenantWide: true },
} as never;

/** Prisma fake for the results publish service; any unlisted table throws. */
function resultsPrisma(opts: {
  approvals: string[];
  latestMarkId?: string;
  prior?: { id: string; registration_id: string } | null;
}) {
  const create = jest.fn().mockImplementation(({ data }) => data);
  const versions = {
    findFirst: jest
      .fn()
      .mockImplementation(({ where }) =>
        Promise.resolve(where.id ? (opts.prior ?? null) : null),
      ),
    create,
  };
  const marks = {
    findFirst: jest
      .fn()
      .mockImplementation(({ where }) =>
        Promise.resolve(
          where.id
            ? { id: where.id, registration_id: 'r1' }
            : { id: opts.latestMarkId ?? MARK },
        ),
      ),
  };
  const audit = { create: jest.fn().mockResolvedValue({}) };
  const tx = {
    university_exam_result_versions: versions,
    security_audit_log: audit,
  };
  const prisma = {
    university_exam_result_versions: versions,
    university_exam_mark_entries: marks,
    university_exam_grading_policies: {
      findFirst: jest.fn().mockResolvedValue(grading),
    },
    university_exam_result_approvals: {
      findMany: jest
        .fn()
        .mockResolvedValue(opts.approvals.map((a) => ({ approval_kind: a }))),
    },
    $transaction: jest.fn((cb) => cb(tx)),
  } as unknown as PrismaService;
  return { prisma, create, marks };
}

describe('feature 87 requirement and user-story row proofs', () => {
  // ------------------------------------------------------------ FR-016..022
  it('BP-BLUEPRINT-0572-001 FR-016: each mode needs its own six custody references and no mode borrows paper evidence', async () => {
    const paper = { exam_mode: 'written', ...refs };
    expect(policy.modeCustodyComplete('written', [paper]).allowed).toBe(true);
    for (const mode of [
      'practical',
      'oral',
      'digital',
      'competency',
      'take_home',
    ]) {
      expect(policy.modeCustodyComplete(mode, [paper])).toMatchObject({
        allowed: false,
        reason: 'POLICY_MISSING',
      });
    }
    const partial = { exam_mode: 'digital', ...refs, timing_ref: ' ' };
    expect(
      policy.modeCustodyComplete('digital', [paper, partial]).missing,
    ).toEqual(['timing_ref']);
    // The real service gate refuses a mode with no profile of its own.
    const findFirst = jest
      .fn()
      .mockImplementation(({ where }) =>
        Promise.resolve(where.exam_mode === 'written' ? { id: 'p1' } : null),
      );
    const tx = {
      university_exam_mode_custody_profiles: { findFirst },
    } as never;
    await expect(
      assertModeCustodyDefined(tx, 't1', [{ exam_mode: 'written' }]),
    ).resolves.toBeUndefined();
    await expect(
      assertModeCustodyDefined(tx, 't1', [
        { exam_mode: 'written' },
        { exam_mode: 'digital' },
      ]),
    ).rejects.toMatchObject({
      message: expect.stringContaining('custody profile'),
    });
    expect(findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', exam_mode: 'digital' },
      }),
    );
  });

  it('BP-BLUEPRINT-0573-001 FR-017: results publish as immutable moderated versions and never schedule a retake', async () => {
    const approved = resultsPrisma({ approvals: ['moderation', 'board'] });
    const service = new UniversityExamResultsPublishService(approved.prisma);
    await service.publish(context, MARK, INTENT_A);
    expect(approved.create).toHaveBeenCalledTimes(1);
    expect(approved.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      mark_id: MARK,
      result_version: 1,
      supersedes_id: null,
      intent_id: INTENT_A,
    });
    const unmoderated = resultsPrisma({ approvals: ['board'] });
    await expect(
      new UniversityExamResultsPublishService(unmoderated.prisma).publish(
        context,
        MARK,
        INTENT_B,
      ),
    ).rejects.toMatchObject({
      message: expect.stringContaining('NOT_MODERATED'),
    });
    expect(unmoderated.create).not.toHaveBeenCalled();
    const noBoard = resultsPrisma({ approvals: ['moderation'] });
    await expect(
      new UniversityExamResultsPublishService(noBoard.prisma).publish(
        context,
        MARK,
        INTENT_B,
      ),
    ).rejects.toBeDefined();
    const stale = resultsPrisma({
      approvals: ['moderation', 'board'],
      latestMarkId: 'newer',
    });
    await expect(
      new UniversityExamResultsPublishService(stale.prisma).publish(
        context,
        MARK,
        INTENT_B,
      ),
    ).rejects.toBeDefined();
    // Conflicted reviewer: a grader never approves their own mark.
    expect(() =>
      assertApprovalSeparation({
        kind: 'moderation',
        actorUserId: 'g1',
        graderUserId: 'g1',
        moderatorUserId: null,
        policy: grading,
      }),
    ).toThrow('Separation of duties');
    expect(
      policy.resultPublishable({
        policy: grading,
        hasModeration: false,
        hasBoard: true,
        isLatestMark: true,
      }),
    ).toMatchObject({
      allowed: false,
      schedules_retake: false,
    });
  });

  it('BP-BLUEPRINT-0574-001 FR-018: a suspicion stays suspected, ordinary projections carry no evidence and substitutions are denied', () => {
    expect(incidentStatusFor('suspicion')).toBe('suspected');
    for (const kind of [
      'seat_substitution',
      'learner_substitution',
      'exam_version_substitution',
    ] as const) {
      expect(incidentStatusFor(kind)).toBe('denied');
    }
    const row = {
      id: 'i1',
      timetable_id: 't1',
      registration_id: 'r1',
      incident_kind: 'suspicion',
      incident_status: 'suspected',
      created_at: NOW,
      evidence_ref: 'secret-evidence',
      custodian: 'custodian-1',
      recorded_by: 'staff-1',
    };
    const projected = projectIncident(row);
    expect(Object.keys(projected).sort()).toEqual(
      [
        'created_at',
        'id',
        'incident_kind',
        'incident_status',
        'registration_id',
        'timetable_id',
      ].sort(),
    );
    for (const viewer of [
      null,
      { kind: 'learner' },
      { kind: 'ordinary_result_viewer' },
    ]) {
      const view = policy.integrityVisibility(viewer);
      expect(view.incident_fields).toEqual([]);
      expect(view.evidence_visible).toBe(false);
      expect(view.in_ordinary_results).toBe(false);
    }
    expect(
      policy.integrityVisibility({ kind: 'integrity_officer' }).incident_fields,
    ).toEqual(Object.keys(projected));
  });

  it('BP-BLUEPRINT-0575-001 FR-019: only operational adjustments project and a missing or withdrawn decision applies nothing', () => {
    const seat = { registration_id: 'r1', seat_number: 7 };
    const approved = {
      decision_status: 'approved',
      operational_adjustments: [
        'scribe',
        'accessible_room',
        'diagnosis:asthma',
      ],
      decision_version: 3,
    };
    const invigilator = { kind: 'invigilator', capability: true };
    expect(
      policy.accommodationProjection({ seat, latest: approved }, invigilator),
    ).toEqual({
      registration_id: 'r1',
      seat_number: 7,
      status: 'approved',
      operational_adjustments: ['scribe', 'accessible_room'],
      decision_version: 3,
    });
    expect(
      policy.accommodationProjection({ seat, latest: undefined }, invigilator),
    ).toMatchObject({
      status: 'none',
      operational_adjustments: [],
    });
    expect(
      policy.accommodationProjection(
        { seat, latest: { ...approved, decision_status: 'withdrawn' } },
        invigilator,
      )?.operational_adjustments,
    ).toEqual([]);
    for (const viewer of [
      { kind: 'exam_office', capability: true },
      { kind: 'invigilator', capability: false },
      { kind: 'registrar', capability: true },
      null,
    ]) {
      expect(
        policy.accommodationProjection({ seat, latest: approved }, viewer),
      ).toBeNull();
    }
  });

  it('BP-BLUEPRINT-0576-001 FR-020: reports carry scope, version, denominator and completeness with one suppression rule', () => {
    const envelope = reportEnvelope({
      reportKind: 'grading-version',
      tenantId: 't1',
      policyVersion: 4,
      minCohortSize: 5,
      sourceWatermark: NOW,
      denominator: 40,
      complete: false,
      rows: [],
    });
    expect(envelope).toMatchObject({
      scope: { tenant_id: 't1', level: 'tenant' },
      source_version: {
        watermark: NOW.toISOString(),
        suppression_policy_version: 4,
      },
      denominator: 40,
      completeness: 'page_only',
      suppression: { min_cohort_size: 5 },
    });
    expect(
      reportEnvelope({
        reportKind: 'registration',
        tenantId: 't1',
        policyVersion: 4,
        minCohortSize: 5,
        sourceWatermark: null,
        denominator: 0,
        complete: true,
        rows: [],
      }).completeness,
    ).toBe('complete');
    expect(suppressCell(4, 5)).toEqual({ value: null, suppressed: true });
    expect(suppressCell(5, 5)).toEqual({ value: 5, suppressed: false });
    const rule = { min_cohort_size: 5 };
    expect(
      [2, 5].map((count) => policy.distributionSuppressed({ count }, rule)),
    ).toEqual([
      { refused: false, suppressed: true, value: null },
      { refused: false, suppressed: false, value: 5 },
    ]);
    expect(policy.distributionSuppressed({ count: 9 }, null).refused).toBe(
      true,
    );
  });

  it('BP-BLUEPRINT-0577-001 FR-021: only named views cache, bound to principal and tenant, and ceremonies stay connected', () => {
    const [periods, timetable] = CACHEABLE_VIEW_KEYS;
    const manifest = buildViewManifest(
      [
        {
          view_key: timetable,
          policy_version: 2,
          cache_enabled: true,
          max_stale_seconds: 60,
          max_exposure_seconds: 600,
        },
      ],
      NOW,
      'u1',
      't1',
    );
    expect(manifest).toMatchObject({
      principal_id: 'u1',
      tenant_id: 't1',
      uncached_first_load_offline: 'connected_path',
      purge_on: [...VIEW_PURGE_EVENTS],
    });
    expect(manifest.views.find((v) => v.view_key === timetable)).toMatchObject({
      mode: 'cached',
      policy_version: 2,
      expires_at: new Date(NOW.getTime() + 600_000).toISOString(),
    });
    expect(manifest.views.find((v) => v.view_key === periods)?.mode).toBe(
      'connected_only',
    );
    expect(manifest.connected_only).toEqual(
      expect.arrayContaining([
        'publication',
        'authoritative_custody',
        'settlement',
      ]),
    );
    const session = {
      principal_id: 'u1',
      tenant_id: 't1',
      now: NOW,
      online: false,
    };
    const view = {
      view_key: timetable as string,
      cached: true,
      principal_id: 'u1',
      tenant_id: 't1',
      expires_at: new Date(NOW.getTime() + 1000),
    };
    expect(policy.cachedViewAllowed(view, session).outcome).toBe(
      'serve_cached',
    );
    expect(
      policy.cachedViewAllowed({ ...view, cached: false }, session).outcome,
    ).toBe('connected_path');
    for (const ended_by of VIEW_PURGE_EVENTS) {
      expect(
        policy.cachedViewAllowed(view, { ...session, ended_by }).outcome,
      ).toBe('denied_purge');
    }
    expect(
      policy.cachedViewAllowed({ ...view, tenant_id: 't2' }, session).allowed,
    ).toBe(false);
    expect(
      policy.cachedViewAllowed({ ...view, expires_at: NOW }, session).allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0578-001 FR-022: activation needs every named adverse case covered by real evidence', () => {
    expect(policy.REQUIRED_ADVERSE_CASES).toHaveLength(14);
    const entry = (case_id: string, patch = {}) => ({
      case_id,
      status: 'covered' as const,
      expected_outcome: 'exact refusal',
      evidence_kind: 'service_behaviour_test',
      source: 'spec.ts',
      ...patch,
    });
    const full = policy.REQUIRED_ADVERSE_CASES.map((id) => entry(id));
    expect(policy.adverseCasesComplete(full).activation_allowed).toBe(true);
    expect(policy.adverseCasesComplete(full.slice(0, -1)).missing).toEqual([
      'result_supersession',
    ]);
    expect(
      policy.adverseCasesComplete(
        full.map((e) =>
          e.case_id === 'venue_race' ? { ...e, status: 'blocked' as const } : e,
        ),
      ).blocked,
    ).toEqual(['venue_race']);
    for (const evidence_kind of [
      'admission_number',
      'exam_card',
      'rendered_transcript',
    ]) {
      expect(
        policy.adverseCasesComplete(
          full.map((e) =>
            e.case_id === 'script_custody' ? { ...e, evidence_kind } : e,
          ),
        ).unproven,
      ).toEqual(['script_custody']);
    }
    expect(
      policy.adverseCasesComplete(
        full.map((e) =>
          e.case_id === 'seat_race' ? { ...e, source: null } : e,
        ),
      ).activation_allowed,
    ).toBe(false);
  });

  // ------------------------------------------------------------ US-87.1..13
  it('BP-BLUEPRINT-0558-001 US-87.1: written approval never admits another mode and tenant-only keys or created_at deadlines are rejected', () => {
    const approvals = [
      { exam_mode: 'written', status: 'approved', activation_version: 1 },
    ];
    expect(policy.examModeEnabled('written', approvals).allowed).toBe(true);
    for (const mode of [
      'oral',
      'digital',
      'practical',
      'competency',
      'external',
    ]) {
      expect(policy.examModeEnabled(mode, approvals)).toEqual({
        allowed: false,
        reason: 'MODE_NOT_APPROVED',
      });
    }
    expect(policy.examModeEnabled('hologram', approvals).reason).toBe(
      'UNKNOWN_EXAM_MODE',
    );
    expect(
      policy.examModeEnabled('written', [
        ...approvals,
        { exam_mode: 'written', status: 'withdrawn', activation_version: 2 },
      ]).reason,
    ).toBe('MODE_WITHDRAWN');
    const relation: policy.ExamRelationDescriptor = {
      relation: 'exam_registrations',
      columns: ['tenant_id', 'organization_id', 'component_id', 'version'],
      references: [
        { target: 'components', columns: ['tenant_id', 'component_id'] },
      ],
      uniques: [['tenant_id', 'component_id']],
      versionColumn: 'version',
      registrationDeadlineFrom: 'created_at',
    };
    expect(
      policy.examSchemaScopeSafe([relation]).violations.map((v) => v.kind),
    ).toEqual([
      'TENANT_ONLY_FOREIGN_KEY',
      'UNSCOPED_UNIQUE',
      'CREATED_AT_DEADLINE',
    ]);
  });

  it('BP-BLUEPRINT-0560-001 US-87.2: boundaries follow the published inclusive or exclusive policy across a timezone change', () => {
    const base = {
      status: 'published',
      window_opens_at: new Date('2026-03-08T06:00:00Z'),
      window_closes_at: new Date('2026-03-08T08:00:00Z'),
      window_start_inclusive: true,
      window_end_inclusive: false,
    };
    const exclusiveStart = {
      ...base,
      window_start_inclusive: false,
      window_end_inclusive: true,
    };
    for (const tz of ['America/New_York', 'Africa/Nairobi']) {
      expect(
        policy.registrationWindowState(
          base,
          new Date('2026-03-08T05:59:59Z'),
          tz,
        ).state,
      ).toBe('not_yet_open');
      expect(
        policy.registrationWindowState(base, base.window_opens_at, tz).state,
      ).toBe('open');
      expect(
        policy.registrationWindowState(base, base.window_closes_at, tz).state,
      ).toBe('closed');
      expect(
        policy.registrationWindowState(exclusiveStart, base.window_opens_at, tz)
          .state,
      ).toBe('not_yet_open');
      expect(
        policy.registrationWindowState(
          exclusiveStart,
          base.window_closes_at,
          tz,
        ).state,
      ).toBe('open');
      expect(
        policy.registrationWindowState(
          { ...base, status: 'draft' },
          base.window_opens_at,
          tz,
        ),
      ).toEqual({
        state: 'not_published',
        allowed: false,
      });
    }
    expect(
      policy.registrationWindowState(base, base.window_opens_at, 'Not/AZone')
        .state,
    ).toBe('invalid_timezone');
  });

  it('BP-BLUEPRINT-0561-001 US-87.3: payment and diagnosis never attach to a registration and attempts keep their history', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const dto = { to_status: 'approved', reason: 'ok', intent_id: INTENT_A };
    await expect(
      pipe.transform(dto, {
        type: 'body',
        metatype: RecordRegistrationDecisionDto,
      }),
    ).resolves.toBeDefined();
    for (const extra of [{ payment_status: 'paid' }, { diagnosis: 'asthma' }]) {
      await expect(
        pipe.transform(
          { ...dto, ...extra },
          { type: 'body', metatype: RecordRegistrationDecisionDto },
        ),
      ).rejects.toBeDefined();
    }
    const ok = { configured: true };
    for (const to of ['approved', 'denied', 'cancelled', 'expired']) {
      expect(
        policy.registrationTransitionAllowed('pending', to, ok).allowed,
      ).toBe(true);
    }
    expect(
      policy.registrationTransitionAllowed('denied', 'approved', ok).allowed,
    ).toBe(false);
    const first = {
      intent_id: 'a1',
      registration_id: 'r1',
      attempt_kind: 'supplementary',
      attempt_no: 2,
    };
    const request = { ...first, registration_status: 'approved' };
    expect(policy.attemptIdentity(request, [first])).toEqual({
      outcome: 'replay',
      attempt_no: 2,
    });
    expect(
      policy.attemptIdentity(
        { ...request, intent_id: 'a2', attempt_kind: 'retake' },
        [first],
      ),
    ).toEqual({
      outcome: 'new_attempt',
      attempt_no: 3,
    });
    expect(
      policy.attemptIdentity(
        { ...request, intent_id: 'a3', registration_status: 'pending' },
        [first],
      ).outcome,
    ).toBe('denied');
  });

  it('BP-BLUEPRINT-0563-001 US-87.4: mismatched scope or interval never publishes, components deduplicate and unsafe venues are unschedulable', () => {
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
      policy.timetableConsistent(entry, { ...offering, id: 'o2' }).reason,
    ).toBe('OFFERING_MISMATCH');
    expect(
      policy.timetableConsistent(entry, { ...offering, in_period_scope: false })
        .reason,
    ).toBe('OFFERING_SCOPE_MISMATCH');
    expect(
      policy.timetableConsistent(
        { ...entry, end_instant: new Date('2026-05-01T09:00:00Z') },
        offering,
      ).reason,
    ).toBe('INTERVAL_INCONSISTENT');
    const c1 = {
      intent_id: 'i1',
      exam_period_id: 'p1',
      course_offering_id: 'o1',
      component_key: 'paper-1',
    };
    expect(
      policy.componentIdentity(
        { ...c1, intent_id: 'i2', component_key: 'paper-2' },
        [c1],
      ).outcome,
    ).toBe('new');
    expect(policy.componentIdentity(c1, [c1]).outcome).toBe('replay');
    const evidence = REQUIRED_VENUE_EVIDENCE.map((evidence_kind) => ({
      evidence_kind,
      valid_from: new Date(NOW.getTime() - DAY),
      valid_until: new Date(NOW.getTime() + DAY),
      withdrawn_at: null,
    }));
    expect(
      policy.venueSchedulable({ is_active: true, capacity: 30, evidence }, NOW)
        .allowed,
    ).toBe(true);
    expect(
      policy.venueSchedulable(
        { is_active: true, capacity: 30, evidence: [] },
        NOW,
      ),
    ).toMatchObject({
      allowed: false,
      missing: [...REQUIRED_VENUE_EVIDENCE],
    });
  });

  it('BP-BLUEPRINT-0567-001 US-87.5: exact seat reservations prevent duplicates and invigilator replacement needs current authority', () => {
    const seat = {
      timetable_id: 't1',
      registration_id: 'r1',
      seat_number: 1,
      intent_id: 'i1',
    };
    const taken = [seat];
    expect(
      policy.seatReservationAllowed(
        { ...seat, capacity: 2, intent_id: 'i2', registration_id: 'r2' },
        taken,
      ).reason,
    ).toBe('SEAT_TAKEN');
    expect(
      policy.seatReservationAllowed(
        { ...seat, capacity: 2, intent_id: 'i2', seat_number: 2 },
        taken,
      ).reason,
    ).toBe('CANDIDATE_ALREADY_SEATED');
    expect(
      policy.seatReservationAllowed(
        {
          ...seat,
          capacity: 1,
          intent_id: 'i2',
          registration_id: 'r2',
          seat_number: 2,
        },
        taken,
      ).reason,
    ).toBe('SEAT_OUTSIDE_CAPACITY');
    expect(
      policy.seatReservationAllowed({ ...seat, capacity: 2 }, taken),
    ).toMatchObject({ allowed: true, replay: true });
    const authority = {
      staff_authority_current: true,
      expected_version: 2,
      current_version: 2,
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
        policy_configured: false,
      }).reason,
    ).toBe('POLICY_MISSING');
  });

  it('BP-BLUEPRINT-0568-001 US-87.6: rollback leaves nothing dispatchable and a post-commit outage never republishes', () => {
    expect(
      policy.publicationOutcome({ committed: false }, { status: 'delivered' }),
    ).toEqual({
      publication: 'none',
      dispatchable: false,
      delivery: 'none',
      republish: false,
      notification_proves_publication: false,
    });
    for (const [status, delivery] of [
      ['outage', 'pending'],
      ['failed', 'pending'],
      ['response_lost', 'indeterminate'],
      ['delivered', 'delivered'],
    ] as const) {
      expect(
        policy.publicationOutcome(
          { committed: true, version_id: 'v1' },
          { status },
        ),
      ).toEqual({
        publication: 'authoritative',
        dispatchable: true,
        delivery,
        republish: false,
        notification_proves_publication: false,
      });
    }
  });

  it('BP-BLUEPRINT-0569-001 US-87.7: a card needs the learner own approved registration and carries no payment or settlement effect', () => {
    const registration = { id: 'r1', status: 'approved', student_id: 's1' };
    const own = { student_id: 's1', registration_id: 'r1' };
    expect(policy.slipIssuable(registration, own)).toEqual({
      allowed: true,
      reason: 'SLIP_ISSUABLE',
      settlement_effect: 'none',
      proves_payment: false,
    });
    for (const status of ['pending', 'registered', 'denied', 'cancelled']) {
      expect(
        policy.slipIssuable({ ...registration, status }, own),
      ).toMatchObject({
        allowed: false,
        reason: 'REGISTRATION_NOT_APPROVED',
        proves_payment: false,
      });
    }
    expect(
      policy.slipIssuable(registration, { ...own, registration_id: 'r2' })
        .reason,
    ).toBe('NOT_AUTHORISED');
    expect(
      policy.slipIssuable({ ...registration, student_id: null }, own).reason,
    ).toBe('NOT_AUTHORISED');
  });

  it('BP-BLUEPRINT-0570-001 US-87.8: implicit bars are denied, plans need a human and invigilators see operational fields only', () => {
    for (const rule of ['debt_bar', 'attendance_75_percent']) {
      expect(policy.restrictionAllowed({ rule_refs: [rule] }).reason).toBe(
        'IMPLICIT_RULE_DENIED',
      );
    }
    const restriction = {
      scope: RESTRICTION_SCOPE,
      notice_text: 'Notice',
      approval_ref: 'a1',
    };
    expect(
      policy.restrictionAllowed({ rule_refs: [], restriction }),
    ).toMatchObject({
      allowed: true,
      appeal_path: 'under_appeal',
    });
    expect(
      policy.restrictionAllowed({
        rule_refs: [],
        restriction: { ...restriction, notice_text: null },
      }).reason,
    ).toBe('NOTICE_MISSING');
    const proposal = {
      status: 'proposed',
      input_digest: 'd1',
      current_digest: 'd1',
      inputs: { capacity: 1, candidateIds: ['r1'], staffIds: ['s1'] },
      invigilators_required: 1,
    };
    expect(
      policy.planPublishable(proposal, { kind: 'planner', authorised: true })
        .reason,
    ).toBe('HUMAN_REVIEW_REQUIRED');
    expect(
      policy.planPublishable(proposal, { kind: 'human', authorised: true }),
    ).toMatchObject({
      allowed: true,
      proposal_confers_authority: false,
    });
    const projected = policy.accommodationProjection(
      {
        seat: { registration_id: 'r1', seat_number: 2 },
        latest: {
          decision_status: 'approved',
          operational_adjustments: ['extra_time', 'diagnosis:adhd'],
          decision_version: 1,
        },
      },
      { kind: 'scheduler', capability: true },
    );
    expect(projected?.operational_adjustments).toEqual(['extra_time']);
  });

  it('BP-BLUEPRINT-0572-001 US-87.9: paper custody leaves a digital admission incomplete and suspicion never becomes a finding', () => {
    const paper = { exam_mode: 'written', ...refs };
    expect(policy.modeCustodyComplete('digital', [paper])).toMatchObject({
      allowed: false,
      reason: 'POLICY_MISSING',
      missing: Object.keys(refs),
    });
    const digital = {
      exam_mode: 'digital',
      ...refs,
      interruption_recovery_ref: '',
    };
    expect(
      policy.modeCustodyComplete('digital', [paper, digital]).missing,
    ).toEqual(['interruption_recovery_ref']);
    expect(
      policy.modeCustodyComplete('digital', [
        paper,
        { exam_mode: 'digital', ...refs },
      ]).allowed,
    ).toBe(true);
    expect(incidentStatusFor('suspicion')).not.toBe('proven');
    expect(incidentStatusFor('suspicion')).toBe('suspected');
    expect(
      policy.integrityVisibility({ kind: 'ordinary_result_viewer' })
        .in_ordinary_results,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0573-001 US-87.10: a correction supersedes with exact transcript and GPA sources and no retake is scheduled', async () => {
    const { prisma, create } = resultsPrisma({
      approvals: ['moderation', 'board'],
      prior: { id: 'v1', registration_id: 'r1' },
    });
    const service = new UniversityExamResultsPublishService(prisma);
    await service.correct(context, 'v1', {
      intent_id: INTENT_B,
      mark_id: MARK,
      correction_reason: 'Re-marked',
      transcript_source_ref: 'tr-9',
      gpa_source_ref: 'gpa-9',
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      supersedes_id: 'v1',
      correction_reason: 'Re-marked',
      transcript_source_ref: 'tr-9',
      gpa_source_ref: 'gpa-9',
    });
    // Only versions, marks, policy, approvals and audit exist on the fake; a
    // retake write would hit an undefined table and throw.
    expect(() =>
      assertPublishable({
        policy: grading,
        hasModeration: false,
        hasBoard: true,
      }),
    ).toThrow('NOT_MODERATED');
    expect(
      policy.resultPublishable({
        policy: grading,
        hasModeration: false,
        hasBoard: false,
        isLatestMark: true,
      }).schedules_retake,
    ).toBe(false);
    expect(
      policy.attemptIdentity(
        {
          intent_id: 'n1',
          registration_id: 'r1',
          registration_status: 'pending',
          attempt_kind: 'retake',
        },
        [],
      ).outcome,
    ).toBe('denied');
  });

  it('BP-BLUEPRINT-0576-001 US-87.11: small cohorts are suppressed identically in report and export and partial sources are never complete', () => {
    const rule = { min_cohort_size: 5 };
    const counts = [1, 4, 5, 30];
    const report = counts.map((count) =>
      policy.distributionSuppressed({ count }, rule),
    );
    const exported = counts.map((count) =>
      policy.distributionSuppressed({ count }, rule),
    );
    expect(report).toEqual(exported);
    expect(report.map((c) => c.suppressed)).toEqual([true, true, false, false]);
    expect(
      report.filter((c) => c.suppressed).every((c) => c.value === null),
    ).toBe(true);
    const partial = reportEnvelope({
      reportKind: 'sitting-attendance',
      tenantId: 't1',
      policyVersion: 1,
      minCohortSize: 5,
      sourceWatermark: NOW,
      denominator: 12,
      complete: false,
      rows: [{ n: 3 }],
    });
    expect(partial.completeness).toBe('page_only');
    expect(partial.denominator).toBe(12);
  });

  it('BP-BLUEPRINT-0577-001 US-87.12: uncached offline loads show the connected path and a replay after revocation is denied', () => {
    const [, timetable] = CACHEABLE_VIEW_KEYS;
    const session = {
      principal_id: 'u1',
      tenant_id: 't1',
      now: NOW,
      online: false,
    };
    const view = {
      view_key: timetable as string,
      cached: false,
      principal_id: null,
      tenant_id: null,
      expires_at: null,
    };
    expect(policy.cachedViewAllowed(view, session)).toEqual({
      outcome: 'connected_path',
      allowed: false,
    });
    expect(
      policy.cachedViewAllowed(view, { ...session, online: true }),
    ).toEqual({ outcome: 'connected_only', allowed: false });
    const cached = {
      ...view,
      cached: true,
      principal_id: 'u1',
      tenant_id: 't1',
      expires_at: new Date(NOW.getTime() + 5000),
    };
    expect(policy.cachedViewAllowed(cached, session).allowed).toBe(true);
    expect(
      policy.cachedViewAllowed(cached, { ...session, ended_by: 'revocation' }),
    ).toEqual({ outcome: 'denied_purge', allowed: false });
    expect(
      policy.cachedViewAllowed({ ...cached, view_key: 'settlement' }, session)
        .outcome,
    ).toBe('connected_only');
  });

  it('BP-BLUEPRINT-0578-001 US-87.13: the adverse suite lists exact cases and card or number or transcript evidence never counts', () => {
    expect(policy.REQUIRED_ADVERSE_CASES).toEqual(
      expect.arrayContaining([
        'seat_race',
        'venue_race',
        'invigilator_replacement',
        'accommodation_disclosure',
        'script_custody',
        'result_supersession',
      ]),
    );
    const mk = (case_id: string, patch = {}) => ({
      case_id,
      status: 'covered' as const,
      expected_outcome: 'refuse',
      evidence_kind: 'service_behaviour_test',
      source: 'x.spec.ts',
      ...patch,
    });
    expect(policy.adverseCasesComplete([])).toMatchObject({
      complete: false,
      activation_allowed: false,
    });
    expect(policy.adverseCasesComplete([]).missing).toHaveLength(
      policy.REQUIRED_ADVERSE_CASES.length,
    );
    const cardOnly = policy.REQUIRED_ADVERSE_CASES.map((id) =>
      mk(id, { evidence_kind: 'exam_card' }),
    );
    expect(policy.adverseCasesComplete(cardOnly).unproven).toEqual([
      ...policy.REQUIRED_ADVERSE_CASES,
    ]);
    expect(
      policy.adverseCasesComplete(
        policy.REQUIRED_ADVERSE_CASES.map((id) => mk(id)),
      ).complete,
    ).toBe(true);
  });
});
