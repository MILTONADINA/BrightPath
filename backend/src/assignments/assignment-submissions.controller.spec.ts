import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Response } from 'express';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { LmsJourneyAdmissionGuard } from './journey/lms-assignment-journey-admission.guard';
import { LMS_JOURNEY_OPERATION } from './journey/lms-assignment-journey.operations';
import { LmsAssignmentJourneyLegacySubmitDto } from './journey/legacy/lms-assignment-legacy.dto';
import {
  admissionCode,
  responseDouble,
  routeGuards,
  routeIsDeprecated,
  routeOperation,
} from './journey/legacy/lms-assignment-legacy.spec-helper';

const INTENT_ID = '00000000-0000-4000-8000-0000000000aa';
import { scenario0639 } from '../lms/lms-assignment-model-anchor-scenarios.spec-helper';

describe('AssignmentSubmissionsController', () => {
  let controller: AssignmentSubmissionsController;

  const service = {
    create: jest.fn(),
    saveDraft: jest.fn(),
    grade: jest.fn(),
    returnToStudent: jest.fn(),
    listForAssignment: jest.fn(),
    getStudentSubmission: jest.fn(),
  };

  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['teacher'],
    headers: { 'idempotency-key': 'idem-key-1234' },
  } as unknown as AuthenticatedRequest;

  const res = () => responseDouble() as unknown as Response & { status: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentSubmissionsController],
      providers: [{ provide: AssignmentSubmissionsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsJourneyAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AssignmentSubmissionsController);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  describe('Feature 64 legacy cutover routing', () => {
    const proto = AssignmentSubmissionsController.prototype;

    it.each([
      ['submit', proto.submit, LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT],
      ['grade', proto.grade, LMS_JOURNEY_OPERATION.RECORD_RESULT],
      ['returnSubmission', proto.returnSubmission, LMS_JOURNEY_OPERATION.RECORD_RESULT],
    ])('%s sits behind LmsJourneyAdmissionGuard and is deprecated', (_name, handler, op) => {
      expect(routeGuards(handler)).toContain(LmsJourneyAdmissionGuard);
      expect(routeOperation(handler)).toBe(op);
      expect(routeIsDeprecated(handler)).toBe(true);
    });

    it.each([
      ['submit', proto.submit],
      ['grade', proto.grade],
      ['returnSubmission', proto.returnSubmission],
    ])('%s answers RELEASE.OPERATION.DISABLED with no admitting profile', async (_n, handler) => {
      expect(await admissionCode(AssignmentSubmissionsController, handler)).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
      expect(await admissionCode(AssignmentSubmissionsController, handler, 'FIRST_SCHOOL_PORTAL_V1')).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    });

    it('leaves the draft, list and own-read routes outside the cutover guard', () => {
      for (const handler of [proto.saveDraft, proto.listForAssignment, proto.getStudentSubmission]) {
        expect(routeGuards(handler)).not.toContain(LmsJourneyAdmissionGuard);
      }
    });
  });

  it('submit delegates intent + Idempotency-Key with the JWT tenant + student, never the body', async () => {
    const outcome = { replayed: false, body: { attemptId: 'att-1', state: 'COMMITTED' } };
    service.create.mockResolvedValue(outcome);
    const r = res();
    const dto = { intent_id: INTENT_ID, text_content: 'My answer', submission_notes: 'note' };
    const result = await controller.submit('asg-1', dto, req, r);
    expect(service.create).toHaveBeenCalledWith('asg-1', 't1', dto, 'u1', 'idem-key-1234');
    expect(result).toEqual(outcome.body);
    expect(r.status).toHaveBeenCalledWith(201);
  });

  it('a replay of the same intent answers 200 with the same body', async () => {
    service.create.mockResolvedValue({ replayed: true, body: { attemptId: 'att-1' } });
    const r = res();
    await controller.submit('asg-1', { intent_id: INTENT_ID }, req, r);
    expect(r.status).toHaveBeenCalledWith(200);
  });

  it('submit rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.submit('asg-1', { intent_id: INTENT_ID }, {} as AuthenticatedRequest, res()),
    ).rejects.toThrow(ForbiddenException);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('saveDraft delegates with the JWT tenant + student, never the body', async () => {
    service.saveDraft.mockResolvedValue({ id: 'sub-1', status: 'draft' });
    const result = await controller.saveDraft(
      'asg-1',
      { text_content: 'Draft body', submission_notes: 'WIP' },
      req,
    );
    expect(service.saveDraft).toHaveBeenCalledWith(
      'asg-1',
      't1',
      { text_content: 'Draft body', submission_notes: 'WIP' },
      'u1',
    );
    expect(result).toEqual({ id: 'sub-1', status: 'draft' });
  });

  it('saveDraft rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.saveDraft('asg-1', {}, {} as AuthenticatedRequest),
    ).rejects.toThrow(ForbiddenException);
    expect(service.saveDraft).not.toHaveBeenCalled();
  });

  it('listForAssignment delegates with the JWT tenant, user and roles', async () => {
    service.listForAssignment.mockResolvedValue([{ id: 'sub-1' }]);
    const result = await controller.listForAssignment('asg-1', req);
    expect(service.listForAssignment).toHaveBeenCalledWith('asg-1', 't1', 'u1', ['teacher']);
    expect(result).toEqual([{ id: 'sub-1' }]);
  });

  it('listForAssignment rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.listForAssignment('asg-1', {} as AuthenticatedRequest),
    ).rejects.toThrow(ForbiddenException);
    expect(service.listForAssignment).not.toHaveBeenCalled();
  });

  it('grade delegates a versioned result request with tenant, dto and user', async () => {
    const body = { resultId: 'res-2', resultVersion: 2, state: 'DRAFT' };
    service.grade.mockResolvedValue({ replayed: false, body });
    const dto = { intent_id: INTENT_ID, score: 9, base_result_version: 1 };
    const r = res();
    const result = await controller.grade('sub-1', dto, req, r);
    expect(service.grade).toHaveBeenCalledWith('sub-1', 't1', dto, 'u1');
    expect(result).toEqual(body);
    expect(r.status).toHaveBeenCalledWith(201);
  });

  it('returnSubmission delegates a RETURN version request with tenant, dto and user', async () => {
    const body = { resultId: 'res-3', resultVersion: 3, state: 'RETURNED' };
    service.returnToStudent.mockResolvedValue({ replayed: false, body });
    const dto = { intent_id: INTENT_ID, feedback: 'Redo', base_result_version: 2 };
    const result = await controller.returnSubmission('sub-1', dto, req, res());
    expect(service.returnToStudent).toHaveBeenCalledWith('sub-1', 't1', dto, 'u1');
    expect(result.state).toBe('RETURNED');
  });

  it('grade rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.grade(
        'sub-1',
        { intent_id: INTENT_ID, score: 1, base_result_version: 0 },
        {} as AuthenticatedRequest,
        res(),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(service.grade).not.toHaveBeenCalled();
  });

  it('getStudentSubmission delegates with the JWT tenant + student only', async () => {
    service.getStudentSubmission.mockResolvedValue({ id: 'sub-1', status: 'draft' });
    const result = await controller.getStudentSubmission('asg-1', req);
    expect(service.getStudentSubmission).toHaveBeenCalledWith('asg-1', 't1', 'u1');
    expect(result).toEqual({ id: 'sub-1', status: 'draft' });
  });

  it('getStudentSubmission rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.getStudentSubmission('asg-1', {} as AuthenticatedRequest),
    ).rejects.toThrow(ForbiddenException);
    expect(service.getStudentSubmission).not.toHaveBeenCalled();
  });
});

/**
 * Feature 64 D4 anchor: at the HTTP surface, only a COMMITTED attempt reads as submitted. The
 * legacy route is denied until a profile admits it, needs a durable intent, carries no file
 * URL field, and passes a non-committed outcome through as not submitted.
 */
describe('BP-BLUEPRINT-0654-001', () => {
  it('BP-BLUEPRINT-0654-AC-001: Transfer or quarantine alone never reads as submitted', async () => {
    const proto = AssignmentSubmissionsController.prototype;
    expect(await admissionCode(AssignmentSubmissionsController, proto.submit)).toBe(
      'RELEASE.OPERATION.DISABLED',
    );

    const missingIntent = await validate(
      plainToInstance(LmsAssignmentJourneyLegacySubmitDto, { text_content: 'x' }),
    );
    expect(missingIntent.map((e) => e.property)).toContain('intent_id');
    const withIntent = plainToInstance(LmsAssignmentJourneyLegacySubmitDto, { intent_id: INTENT_ID });
    expect(await validate(withIntent)).toEqual([]);
    expect(Object.keys(withIntent)).not.toContain('file_urls');

    const service = {
      create: jest.fn().mockResolvedValue({
        replayed: false,
        body: { attemptId: null, attemptNo: null, state: 'PENDING', submitted: false, lateness: null },
      }),
    };
    const controller = new AssignmentSubmissionsController(
      service as unknown as AssignmentSubmissionsService,
    );
    const req = { user: { sub: 'u1', tenant_id: 't1' }, headers: {} } as unknown as AuthenticatedRequest;
    const body = (await controller.submit(
      'asg-1',
      { intent_id: INTENT_ID },
      req,
      responseDouble() as unknown as Response,
    )) as { state: string; submitted: boolean };
    expect(body).toMatchObject({ state: 'PENDING', submitted: false });
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D4 joined journey', () => {
  it('BP-BLUEPRINT-0639-AC-001: Apply a lateness fact as a mutable before/after penalty score', async () => {
    // POST /assignments/submissions/:id/grade through the controller over the real
    // AssignmentSubmissionsService: a penalized score on a versioned assignment is refused
    // for a teacher and for a scripted admin caller alike.
    const callers: string[] = [];
    await scenario0639(async (service, score) => {
      const controller = new AssignmentSubmissionsController(service);
      let last: unknown;
      for (const roles of [['teacher'], ['admin']]) {
        callers.push(roles[0]);
        last = await controller
          .grade(
            'legacy-row',
            { score, feedback: 'late: -15' } as never,
            {
              user: { sub: 'u-teacher', tenant_id: 'tenant-1' },
              userRoles: roles,
            } as unknown as AuthenticatedRequest,
          )
          .catch((e: unknown) => e);
        expect(last).toMatchObject({
          code: 'SUBMISSION_RESULT_COLUMNS_FORBIDDEN',
        });
      }
      throw last;
    });
    expect(callers).toEqual(['teacher', 'admin']);
  });
});
