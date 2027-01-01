import { BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { adverseCasesComplete } from '../common/graph-tertiary-examination-policy-helper';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityExamSeatsService } from './university-exam-seats.service';
import { UniversityExamVenueEvidenceService } from './university-exam-venue-evidence.service';
import { UniversityExamScheduleVersionService } from './university-exam-schedule-version.service';
import { UniversityExamInvigilatorLifecycleService } from './university-exam-invigilator-lifecycle.service';
import { UniversityExamInvigilatorReplaceService } from './university-exam-invigilator-replace.service';
import { UniversityExamAttemptsService } from './university-exam-attempts.service';
import { UniversityExamDecisionsService } from './university-exam-decisions.service';
import { UniversityExamResultDecisionsService } from './university-exam-result-decisions.service';
import { UniversityExamCustodyService } from './university-exam-custody.service';
import { UniversityExamResultsPublishService } from './university-exam-results-publish.service';
import { UniversityExamSlipsService } from './university-exam-slips.service';
import { localWallTimeToInstant } from './university-exam-venue-safety.helper';
import {
  TERTIARY_EXAM_ADVERSE_SUITE,
  tertiaryExamActivationReview,
} from './tertiary-examination.helper';

/**
 * FR-022 / US-87.13 adverse cases that have an in-repo source and are not in
 * university-exam-adverse-cases.spec.ts. Each case drives the real service
 * against a stateful Prisma double and asserts the exact refusal or recovery
 * and that prior history is kept. Cases without a source in this repository
 * (applicant identity swap, qualification/equivalency evidence, offers,
 * cross-school replay, award rules) are NOT asserted here; they are listed as
 * blocked in TERTIARY_EXAM_ADVERSE_SUITE so activation stays denied.
 */
type Row = Record<string, any>;

const TENANT = 'tenant-1';
const USER = 'officer-1';
const TZ = 'Africa/Lusaka';
const SLOT = '00000000-0000-4000-8000-0000000000e1';
const PERIOD = '00000000-0000-4000-8000-0000000000e2';
const VENUE = '00000000-0000-4000-8000-0000000000e3';
const REG = '00000000-0000-4000-8000-0000000000e4';
const REG_2 = '00000000-0000-4000-8000-0000000000e5';
const STUDENT = '00000000-0000-4000-8000-0000000000e6';
const intent = (n: number) =>
  `22222222-2222-4222-8222-${String(n).padStart(12, '0')}`;
const context = universityTestContext(TENANT, USER);
const db = (prisma: unknown) => prisma as PrismaService;
const p2002 = () => Object.assign(new Error('unique'), { code: 'P2002' });

afterEach(() => jest.clearAllMocks());

describe('FR-022 US-87.13 adverse cases', () => {
  it('seat race: matching counts but an overlapping learner seat is refused and the winner stands', async () => {
    const seats: Row[] = [];
    const prisma = {
      university_exam_timetable: {
        findFirst: jest.fn().mockResolvedValue({
          id: SLOT,
          exam_period_id: PERIOD,
          exam_venue_id: VENUE,
          published_at: new Date('2026-11-01T00:00:00.000Z'),
        }),
      },
      university_exam_venues: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ capacity: 2, is_active: true }),
      },
      university_exam_registrations: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ exam_period_id: PERIOD, status: 'approved' }),
      },
      university_exam_seat_reservations: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            seats.find((s) => s.intent_id === where.intent_id) ?? null,
          ),
        ),
        findMany: jest.fn(() => Promise.resolve([...seats])),
        count: jest.fn(() => Promise.resolve(seats.length)),
        create: jest.fn(({ data }: { data: Row }) => {
          if (
            seats.some(
              (s) =>
                s.seat_number === data.seat_number ||
                s.registration_id === data.registration_id,
            )
          ) {
            return Promise.reject(p2002());
          }
          seats.push({ ...data });
          return Promise.resolve({ ...data });
        }),
      },
    };
    const service = new UniversityExamSeatsService(db(prisma));
    // Two allocators each believe one seat is used (matching counts) and race.
    await service.reserveSeat(context, SLOT, {
      registration_id: REG,
      seat_number: 1,
      intent_id: intent(1),
    });
    await expect(
      service.reserveSeat(context, SLOT, {
        registration_id: REG,
        seat_number: 2,
        intent_id: intent(2),
      }),
    ).rejects.toThrow('Candidate or seat is already reserved for this session');
    await expect(
      service.reserveSeat(context, SLOT, {
        registration_id: REG_2,
        seat_number: 1,
        intent_id: intent(3),
      }),
    ).rejects.toThrow(ConflictException);
    expect(seats).toEqual([
      expect.objectContaining({ registration_id: REG, seat_number: 1 }),
    ]);
    const listed = await service.listSeats(context, SLOT);
    expect(listed.students_allocated).toBe(1);
  });

  it('venue race: evidence withdrawn after drafting refuses publication and keeps the prior state', async () => {
    const start = localWallTimeToInstant('2026-11-20', '09:00:00', TZ);
    const end = localWallTimeToInstant('2026-11-20', '11:00:00', TZ);
    const evidence: Row[] = [
      'accessibility',
      'safety_inspection',
      'power',
      'equipment',
    ].map((kind, i) => ({
      id: `ev-${i}`,
      evidence_kind: kind,
      valid_from: new Date(start.getTime() - 86_400_000),
      valid_until: new Date(end.getTime() + 86_400_000),
      withdrawn_at: null,
    }));
    const slot = {
      id: SLOT,
      exam_venue_id: VENUE,
      exam_date: new Date('2026-11-20T00:00:00.000Z'),
      start_time: new Date('1970-01-01T09:00:00.000Z'),
      end_time: new Date('1970-01-01T11:00:00.000Z'),
      school_timezone: TZ,
      calendar_id: 'gregorian',
      start_instant: start,
      end_instant: end,
      published_at: null,
      exam_mode: 'written',
    };
    const prisma: Row = {
      tenants: { findFirst: jest.fn().mockResolvedValue({ timezone: TZ }) },
      university_exam_venue_evidence: {
        updateMany: jest.fn(({ where }: { where: Row }) => {
          const row = evidence.find(
            (e) => e.id === where.id && !e.withdrawn_at,
          );
          if (row) row.withdrawn_at = new Date();
          return Promise.resolve({ count: row ? 1 : 0 });
        }),
        groupBy: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            [
              ...new Set(
                evidence
                  .filter(
                    (e) =>
                      e.withdrawn_at === null &&
                      e.valid_from <= where.valid_from.lte &&
                      e.valid_until >= where.valid_until.gte &&
                      where.evidence_kind.in.includes(e.evidence_kind),
                  )
                  .map((e) => e.evidence_kind),
              ),
            ].map((evidence_kind) => ({ evidence_kind })),
          ),
        ),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      university_exam_venues: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: VENUE, capacity: 200, is_active: true }),
      },
      university_exam_timetable: {
        findMany: jest.fn().mockResolvedValue([slot]),
        updateMany: jest.fn(),
      },
      university_exam_invigilators: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      university_exam_schedule_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));

    await new UniversityExamVenueEvidenceService(db(prisma)).withdrawEvidence(
      context,
      'ev-1',
    );
    await expect(
      new UniversityExamScheduleVersionService(db(prisma)).publishVersion(
        context,
        {
          slot_ids: [SLOT],
          intent_id: intent(4),
        },
      ),
    ).rejects.toThrow(
      'Exam venue lacks current evidence for: safety_inspection',
    );
    // Prior state kept: the slot was not marked published, no version written,
    // and the withdrawn evidence row is kept (withdrawn, never deleted).
    expect(prisma.university_exam_timetable.updateMany).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_schedule_versions.create,
    ).not.toHaveBeenCalled();
    expect(prisma.university_exam_venue_evidence.delete).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_venue_evidence.deleteMany,
    ).not.toHaveBeenCalled();
    expect(evidence).toHaveLength(4);
    expect(evidence[1].withdrawn_at).toBeInstanceOf(Date);
  });

  it('invigilator replacement: expired authority or a missing acknowledgment is refused and history is preserved', async () => {
    const row = {
      id: 'inv-1',
      tenant_id: TENANT,
      tertiary_exam_timetable_id: SLOT,
      staff_id: 'staff-1',
      exam_venue_id: null,
      lifecycle_status: 'confirmed',
      lifecycle_version: 3,
      replaces_invigilator_id: null,
    };
    const prisma: Row = {
      tenants: { findFirst: jest.fn().mockResolvedValue({ timezone: TZ }) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      university_exam_invigilators: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(where.staff_id ? null : row),
        ),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      university_exam_invigilator_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      university_exam_invigilator_policies: {
        findFirst: jest.fn().mockResolvedValue({
          policy_version: 2,
          acknowledgment_required: true,
        }),
      },
      university_exam_invigilator_acknowledgments: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(),
    };
    const lifecycle = new UniversityExamInvigilatorLifecycleService(db(prisma));
    const service = new UniversityExamInvigilatorReplaceService(
      db(prisma),
      lifecycle,
    );
    const body = {
      expected_version: 3,
      replacement_staff_id: 'staff-2',
      reason: 'Contract ended',
      intent_id: intent(5),
    };
    await expect(service.replace(context, 'inv-1', body)).rejects.toThrow(
      'Replacement staff authority is not current for this tenant',
    );
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-2' });
    await expect(service.replace(context, 'inv-1', body)).rejects.toThrow(
      'Replacement invigilator has no acknowledgment under the policy; replacement refused',
    );
    prisma.university_exam_invigilator_policies.findFirst.mockResolvedValue(
      null,
    );
    await expect(service.replace(context, 'inv-1', body)).rejects.toThrow(
      'Invigilator acknowledgment policy is not configured',
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_invigilators.updateMany,
    ).not.toHaveBeenCalled();
    expect(prisma.university_exam_invigilators.create).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_invigilator_transitions.create,
    ).not.toHaveBeenCalled();
    expect(row.lifecycle_status).toBe('confirmed');
  });

  it('attempt replay: a repeated request dedupes to the original while an authorised supplementary attempt is kept', async () => {
    const attempts: Row[] = [];
    const prisma: Row = {
      university_exam_registrations: {
        findFirst: jest.fn().mockResolvedValue({ id: REG, status: 'approved' }),
      },
      university_exam_attempts: {
        findFirst: jest.fn(({ where }: { where: Row }) => {
          if (where.intent_id) {
            return Promise.resolve(
              attempts.find((a) => a.intent_id === where.intent_id) ?? null,
            );
          }
          const max = attempts.reduce((m, a) => Math.max(m, a.attempt_no), 0);
          return Promise.resolve(max ? { attempt_no: max } : null);
        }),
        create: jest.fn(({ data }: { data: Row }) => {
          attempts.push({ ...data });
          return Promise.resolve({ ...data });
        }),
      },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    const service = new UniversityExamAttemptsService(db(prisma));
    const deferred = {
      attempt_kind: 'deferred' as const,
      reason: 'Illness',
      intent_id: intent(6),
    };
    const supplementary = {
      ...deferred,
      attempt_kind: 'supplementary' as const,
      intent_id: intent(7),
    };

    const original = await service.recordAttempt(context, REG, deferred);
    await service.recordAttempt(context, REG, deferred);
    await service.recordAttempt(context, REG, deferred);
    const extra = await service.recordAttempt(context, REG, supplementary);
    expect(prisma.university_exam_attempts.create).toHaveBeenCalledTimes(2);
    expect(attempts.map((a) => [a.attempt_no, a.attempt_kind])).toEqual([
      [2, 'deferred'],
      [3, 'supplementary'],
    ]);
    expect((original as Row).attempt_no).toBe(2);
    expect((extra as Row).attempt_no).toBe(3);
  });

  it('deferral and withdrawal race: the losing decision is refused and the winner and history are kept', async () => {
    // Withdrawal (cancel) races approval on the same registration (FR-004 CAS).
    const registration = { id: REG, status: 'pending' };
    const decisions: Row[] = [];
    const prisma: Row = {
      university_exam_registrations: {
        findFirst: jest.fn().mockResolvedValue({ ...registration }),
        updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
          if (registration.status !== where.status)
            return Promise.resolve({ count: 0 });
          registration.status = data.status;
          return Promise.resolve({ count: 1 });
        }),
      },
      university_exam_registration_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Row }) => {
          decisions.push(data);
          return Promise.resolve(data);
        }),
      },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    const service = new UniversityExamDecisionsService(db(prisma));
    const [approve, withdraw] = await Promise.allSettled([
      service.recordDecision(context, REG, {
        to_status: 'approved',
        reason: 'Eligible',
        intent_id: intent(8),
      }),
      service.recordDecision(context, REG, {
        to_status: 'cancelled',
        reason: 'Learner withdrew',
        intent_id: intent(9),
      }),
    ]);
    expect(approve.status).toBe('fulfilled');
    expect(withdraw.status).toBe('rejected');
    expect((withdraw as PromiseRejectedResult).reason.message).toBe(
      'Registration changed concurrently; re-read it and retry',
    );
    expect(decisions).toHaveLength(1);
    expect(registration.status).toBe('approved');

    // A deferral decided on a result version that was superseded meanwhile.
    const results: Row = {
      university_exam_result_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      university_exam_result_versions: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            where.supersedes_id
              ? { id: 'version-2' }
              : { id: 'version-1', registration_id: REG },
          ),
        ),
      },
      $transaction: jest.fn(),
    };
    const refusal = await new UniversityExamResultDecisionsService(db(results))
      .recordDecision(context, 'version-1', {
        decision_kind: 'deferred',
        reason: 'Illness',
        notice_ref: 'notice-1',
        intent_id: intent(10),
      })
      .catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(ErrorCode.STATE_CONFLICT);
    expect(
      results.university_exam_result_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('script custody interruption: the handover gap is recorded attributably and never reconstructed', async () => {
    const gaps: Row[] = [];
    const prisma = {
      university_exam_timetable: {
        findFirst: jest.fn().mockResolvedValue({ id: SLOT }),
      },
      university_exam_custody_gaps: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            gaps.find((g) => g.intent_id === where.intent_id) ?? null,
          ),
        ),
        create: jest.fn(({ data }: { data: Row }) => {
          gaps.push({ ...data });
          return Promise.resolve({ ...data });
        }),
        update: jest.fn(),
      },
    };
    const service = new UniversityExamCustodyService(db(prisma));
    const body = {
      handover_kind: 'paper' as const,
      gap_from_actor: 'invigilator-a',
      gap_to_actor: 'exam-office-b',
      gap_reason: 'Power cut during script collection',
      intent_id: intent(11),
    };
    const gap = (await service.recordGap(context, SLOT, body)) as Row;
    expect(gap).toMatchObject({
      timetable_id: SLOT,
      handover_kind: 'paper',
      gap_from_actor: 'invigilator-a',
      gap_to_actor: 'exam-office-b',
      recorded_by: USER,
    });
    await service.recordGap(context, SLOT, body);
    expect(gaps).toHaveLength(1);
    await expect(
      service.recordGap(context, SLOT, {
        ...body,
        gap_to_actor: 'invigilator-a',
        intent_id: intent(12),
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.university_exam_custody_gaps.update).not.toHaveBeenCalled();
  });

  it('result supersession: a correction inserts a new version and the prior version stays immutable', async () => {
    const versions: Row[] = [
      {
        id: 'version-1',
        registration_id: REG,
        result_version: 1,
        mark_id: 'mark-1',
      },
    ];
    const prior = { ...versions[0] };
    const prisma: Row = {
      university_exam_result_versions: {
        findFirst: jest.fn(({ where }: { where: Row }) => {
          if (where.intent_id) return Promise.resolve(null);
          if (where.id)
            return Promise.resolve(
              versions.find((v) => v.id === where.id) ?? null,
            );
          return Promise.resolve({ result_version: versions.length });
        }),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = { id: `version-${versions.length + 1}`, ...data };
          versions.push(row);
          return Promise.resolve(row);
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      university_exam_mark_entries: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'mark-2', registration_id: REG }),
      },
      university_exam_registrations: { findFirst: jest.fn() },
      university_exam_grading_policies: {
        findFirst: jest.fn().mockResolvedValue({
          policy_version: 1,
          moderation_required: true,
          board_approval_required: false,
          separation_required: false,
        }),
      },
      university_exam_result_approvals: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ approval_kind: 'moderation' }]),
      },
      security_audit_log: { create: jest.fn() },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    const corrected = (await new UniversityExamResultsPublishService(
      db(prisma),
    ).correct(context, 'version-1', {
      intent_id: intent(13),
      mark_id: 'mark-2',
      correction_reason: 'Remark after appeal',
      transcript_source_ref: 'transcript-line-4',
      gpa_source_ref: 'gpa-run-9',
    })) as Row;
    expect(corrected).toMatchObject({
      result_version: 2,
      supersedes_id: 'version-1',
      transcript_source_ref: 'transcript-line-4',
    });
    expect(versions[0]).toEqual(prior);
    expect(
      prisma.university_exam_result_versions.update,
    ).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_result_versions.updateMany,
    ).not.toHaveBeenCalled();
    expect(prisma.security_audit_log.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          event_type: 'university.exam_result.corrected',
        }),
      }),
    );
  });

  it('acceptance proof: a slip or admission number is never acceptance proof', async () => {
    const registration: Row = {
      id: REG,
      status: 'cancelled',
      student_id: STUDENT,
    };
    const prisma: Row = {
      tenants: { findFirst: jest.fn().mockResolvedValue({ timezone: TZ }) },
      university_exam_registrations: {
        findFirst: jest.fn().mockResolvedValue(registration),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      university_exam_slips: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'slip-1', registration_id: REG }),
        create: jest.fn(),
      },
    };
    const service = new UniversityExamSlipsService(db(prisma));
    // A previously issued slip replays as a record only; it does not revive a
    // cancelled registration or change any status.
    await expect(
      service.issueSlip(context, REG, { intent_id: intent(14) }),
    ).resolves.toEqual({
      id: 'slip-1',
      registration_id: REG,
    });
    prisma.university_exam_slips.findFirst.mockResolvedValue(null);
    await expect(
      service.issueSlip(context, REG, { intent_id: intent(15) }),
    ).rejects.toThrow('A slip needs an approved registration');
    expect(prisma.university_exam_registrations.update).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_registrations.updateMany,
    ).not.toHaveBeenCalled();
    expect(registration.status).toBe('cancelled');

    // In the adverse-suite gate a card, admission number or rendered transcript
    // never counts as the evidence for a case.
    const asCards = TERTIARY_EXAM_ADVERSE_SUITE.map((entry) => ({
      ...entry,
      status: 'covered' as const,
      expected_outcome: entry.expected_outcome ?? 'n/a',
      source: entry.source ?? 'n/a',
      evidence_kind: 'admission_number',
    }));
    expect(adverseCasesComplete(asCards).activation_allowed).toBe(false);
    expect(tertiaryExamActivationReview().activation_allowed).toBe(false);
  });
});
