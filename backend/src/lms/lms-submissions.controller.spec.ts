import { Test, TestingModule } from '@nestjs/testing';
import type { Response } from 'express';
import { LmsSubmissionsController } from './lms-submissions.controller';
import { LmsSubmissionsService } from './lms-submissions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { LmsJourneyAdmissionGuard } from '../assignments/journey/lms-assignment-journey-admission.guard';
import { LMS_JOURNEY_OPERATION } from '../assignments/journey/lms-assignment-journey.operations';
import { LmsAssignmentAttemptService } from '../assignments/journey/lms-assignment-attempt.service';
import { DisabledJourneyFileStatePort } from '../assignments/journey/lms-assignment-file-state.port';
import {
  ASSIGNMENT,
  ATTEMPT,
  INTENT,
  LEARNER,
  TENANT,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withEnrolledLearner,
} from '../assignments/journey/lms-assignment-journey.spec-helper';
import {
  admissionCode,
  responseDouble,
  routeGuards,
  routeIsDeprecated,
  routeOperation,
} from '../assignments/journey/legacy/lms-assignment-legacy.spec-helper';

describe('LmsSubmissionsController', () => {
  let controller: LmsSubmissionsController;
  const service = { submit: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsSubmissionsController],
      providers: [{ provide: LmsSubmissionsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsJourneyAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LmsSubmissionsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    headers: { 'idempotency-key': 'idem-key-1234' },
  };

  it('sits behind LmsJourneyAdmissionGuard for SUBMIT_ATTEMPT and is deprecated', async () => {
    const handler = LmsSubmissionsController.prototype.submit;
    expect(routeGuards(handler)).toContain(LmsJourneyAdmissionGuard);
    expect(routeOperation(handler)).toBe(LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT);
    expect(routeIsDeprecated(handler)).toBe(true);
    expect(await admissionCode(LmsSubmissionsController, handler)).toBe('RELEASE.OPERATION.DISABLED');
  });

  it('delegates with the JWT tenant + subject, assignment id, dto and Idempotency-Key', async () => {
    service.submit.mockResolvedValue({ replayed: false, body: { attemptId: 'att-1' } });
    const dto = { intent_id: INTENT, submission_text: 'answer' };
    const res = responseDouble();
    const out = await controller.submit('a1', dto, req, res as unknown as Response);
    expect(service.submit).toHaveBeenCalledWith('t1', 'u1', 'a1', dto, 'idem-key-1234');
    expect(out).toEqual({ attemptId: 'att-1' });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('answers 200 for a replay of the same intent', async () => {
    service.submit.mockResolvedValue({ replayed: true, body: { attemptId: 'att-1' } });
    const res = responseDouble();
    await controller.submit('a1', { intent_id: INTENT }, req, res as unknown as Response);
    expect(res.status).toHaveBeenCalledWith(200);
  });
});

/**
 * Feature 64 D4 anchor: the LMS submit surface delegates to the one attempt service, so a late
 * receipt whose transfer started before the deadline is accepted as a COMMITTED attempt with a
 * REVIEW_REQUIRED lateness fact and the treatment 'none'; nothing is refused or penalised.
 */
describe('BP-BLUEPRINT-0656-001', () => {
  it('BP-BLUEPRINT-0656-AC-001: Indeterminate delay routes to review instead of a penalty', async () => {
    expect(
      await admissionCode(LmsSubmissionsController, LmsSubmissionsController.prototype.submit),
    ).toBe('RELEASE.OPERATION.DISABLED');

    const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
      assignment_submissions: Record<string, jest.Mock>;
    };
    const due = new Date(Date.now() - 60_000);
    withAssignment(prisma, { due_date: due });
    withEnrolledLearner(prisma, due);
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    const receipt = new Date();
    prisma.assignment_attempts.create.mockResolvedValue({
      id: ATTEMPT,
      attempt_no: 1,
      state: 'COMMITTED',
      receipt_at: receipt,
    });
    prisma.assignment_submissions = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'legacy-1' }),
      updateMany: jest.fn(),
    };
    const attempts = new LmsAssignmentAttemptService(asPrisma(prisma), new DisabledJourneyFileStatePort());
    const controller = new LmsSubmissionsController(new LmsSubmissionsService(asPrisma(prisma), attempts));
    // The dual-write re-reads the committed attempt and its lateness fact.
    prisma.assignment_attempts.findFirst.mockImplementation(async (args: { where: { id?: string } }) =>
      args.where.id === ATTEMPT ? { student_id: 'student-1', text_body: 'essay', receipt_at: receipt } : null,
    );
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue({ classification: 'LATE' });

    const res = responseDouble();
    const body = (await controller.submit(
      ASSIGNMENT,
      { intent_id: INTENT, submission_text: 'essay' },
      { user: { sub: LEARNER, tenant_id: TENANT }, headers: {} } as any,
      res as unknown as Response,
    )) as Record<string, unknown>;

    const fact = prisma.assignment_lateness_facts.create.mock.calls[0][0].data;
    expect(fact).toMatchObject({ classification: 'LATE', review_state: 'OPEN' });
    expect(body).toMatchObject({
      state: 'COMMITTED',
      submitted: true,
      review: 'REVIEW_REQUIRED',
      lateTreatment: 'none',
    });
    // No mark exists on an attempt and the legacy projection carries no score or penalty.
    const legacy = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(legacy).toMatchObject({ status: 'late', file_urls: [] });
    expect(legacy).not.toHaveProperty('score');

    // A free-form file URL is still refused (FR-007) before any attempt.
    expect(
      await codeOf(
        controller.submit(
          ASSIGNMENT,
          { intent_id: INTENT, file_urls: ['https://x/y.pdf'] },
          { user: { sub: LEARNER, tenant_id: TENANT }, headers: {} } as any,
          responseDouble() as unknown as Response,
        ),
      ),
    ).toBe('LMS.ASSIGNMENT.LEGACY_PATH_DENIED');
  });
});
