import { controllerDriver } from './lms-quiz-acceptance.spec-helper';
import {
  ac0642,
  ac0644,
  ac0648,
  ac0649,
} from './lms-quiz-acceptance-scenarios.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { AssessmentsController } from './assessments.controller';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { AssessmentListReadRequest } from './assessments-list-read.guard';
import {
  AssessmentType,
  type CreateAssessmentDto,
} from './dto/create-assessment.dto';
import { PrismaService } from '../prisma/prisma.service';
import { LmsQuizJourneyAnswerService } from './lms-quiz-journey-answer.service';
import { LmsQuizJourneyAttemptController } from './lms-quiz-journey-attempt.controller';
import { LmsQuizJourneyAttemptService } from './lms-quiz-journey-attempt.service';
import { LmsQuizJourneyController } from './lms-quiz-journey.controller';
import { LmsQuizJourneyPublishService } from './lms-quiz-journey-publish.service';
import { LmsQuizJourneyReadService } from './lms-quiz-journey-read.service';
import { LmsQuizJourneyStaffService } from './lms-quiz-journey-staff.service';
import {
  requireLmsIdempotencyKey,
  type LmsQuizJourneyRequest,
} from './lms-quiz-journey.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { QUIZ, SCHOOL, SCOPE, TENANT } from './lms-quiz-journey.spec-helper';
import {
  T0,
  runClockBackDisconnectScenario,
  timedQuizWorld,
  type LmsAttemptJourneyApi,
} from './lms-quiz-journey-0658.spec-helper';

describe('AssessmentsController', () => {
  let controller: AssessmentsController;
  let readController: AssessmentsReadController;

  const mockAssessmentsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    getStatistics: jest.fn(),
    findGrades: jest.fn(),
    update: jest.fn(),
    updateStatus: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssessmentsController, AssessmentsReadController],
      providers: [
        // AssessmentListReadGuard (INV-AUTHZ-046) injects PrismaService; the guard is not exercised here.
        { provide: PrismaService, useValue: {} },
        { provide: AssessmentsService, useValue: mockAssessmentsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssessmentsController>(AssessmentsController);
    readController = module.get<AssessmentsReadController>(
      AssessmentsReadController,
    );
    // Bridge the read handlers that moved to AssessmentsReadController so the
    // existing tests calling controller.findAll/findOne/getStatistics/findGrades
    // continue to exercise the live read controller.
    (controller as any).findAll = (...args: any[]) =>
      (readController.findAll as any)(...args);
    (controller as any).findOne = (...args: any[]) =>
      (readController.findOne as any)(...args);
    (controller as any).getStatistics = (...args: any[]) =>
      (readController.getStatistics as any)(...args);
    (controller as any).findGrades = (...args: any[]) =>
      (readController.findGrades as any)(...args);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // Route wiring, not mere existence: each handler is bound to its verb and
  // path under @Controller('assessments').
  it.each<[string, RequestMethod, string]>([
    ['findAll', RequestMethod.GET, '/'],
    ['findOne', RequestMethod.GET, ':id'],
    ['getStatistics', RequestMethod.GET, ':id/statistics'],
    ['findGrades', RequestMethod.GET, ':id/grades'],
  ])('read handler %s is routed as %s %s', (name, method, path) => {
    const handler = Object.getOwnPropertyDescriptor(
      AssessmentsReadController.prototype,
      name,
    )?.value;
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(method);
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(path);
    expect(Reflect.getMetadata(PATH_METADATA, AssessmentsReadController)).toBe(
      'assessments',
    );
  });

  it.each<[string, RequestMethod, string]>([
    ['create', RequestMethod.POST, '/'],
    ['update', RequestMethod.PATCH, ':id'],
    ['updateStatus', RequestMethod.PATCH, ':id/status'],
    ['remove', RequestMethod.DELETE, ':id'],
  ])('write handler %s is routed as %s %s', (name, method, path) => {
    const handler = Object.getOwnPropertyDescriptor(
      AssessmentsController.prototype,
      name,
    )?.value;
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(method);
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(path);
    expect(Reflect.getMetadata(PATH_METADATA, AssessmentsController)).toBe(
      'assessments',
    );
  });

  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['teacher'],
  };

  describe('create', () => {
    it('should delegate to service with userId', async () => {
      mockAssessmentsService.create.mockResolvedValue({ id: 'a1' });
      const result = await controller.create({ name: 'Midterm' } as any, req);
      expect(mockAssessmentsService.create).toHaveBeenCalledWith(
        { name: 'Midterm' },
        'u1',
        ['teacher'],
      );
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('findAll', () => {
    it('should delegate with filters', async () => {
      mockAssessmentsService.findAll.mockResolvedValue([]);
      // R: findAll gained a `type` filter arg (before req) for the Type dropdown.
      await controller.findAll(
        'c1',
        't1',
        's1',
        'draft',
        'exam',
        100,
        undefined,
        req,
      );
      expect(mockAssessmentsService.findAll).toHaveBeenCalledWith(
        't1',
        {
          classId: 'c1',
          termId: 't1',
          subjectId: 's1',
          status: 'draft',
          type: 'exam',
          limit: 100,
          after: undefined,
        },
        { userId: 'u1', roles: ['teacher'] },
      );
    });
  });

  describe('findOne', () => {
    it('should return single assessment', async () => {
      mockAssessmentsService.findOne.mockResolvedValue({ id: 'a1' });
      const result = await controller.findOne('a1', req);
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('getStatistics', () => {
    it('should return assessment stats', async () => {
      mockAssessmentsService.getStatistics.mockResolvedValue({
        count: 10,
        average: 75,
      });
      const result = await controller.getStatistics('a1', req);
      expect(result.average).toBe(75);
    });
  });

  describe('update', () => {
    it('should update assessment', async () => {
      mockAssessmentsService.update.mockResolvedValue({
        id: 'a1',
        name: 'Updated',
      });
      const result = await controller.update('a1', { name: 'Updated' } as any, {
        ...req,
        userRoles: ['teacher'],
      });
      expect(result.name).toBe('Updated');
      // object-level auth: caller (userId + roles) forwarded to the service
      expect(mockAssessmentsService.update).toHaveBeenCalledWith(
        'a1',
        't1',
        { name: 'Updated' },
        { userId: 'u1', roles: ['teacher'], impersonated: false },
      );
    });
  });

  describe('updateStatus', () => {
    it('should update status', async () => {
      mockAssessmentsService.updateStatus.mockResolvedValue({
        id: 'a1',
        status: 'published',
      });
      const result = await controller.updateStatus(
        'a1',
        { status: 'published' } as any,
        req,
      );
      expect(result.status).toBe('published');
    });
  });

  describe('remove', () => {
    it('should delete assessment', async () => {
      mockAssessmentsService.delete.mockResolvedValue({ count: 1 });
      const result = await controller.remove('a1', {
        ...req,
        userRoles: ['teacher'],
      });
      expect(result).toEqual({ count: 1 });
      expect(mockAssessmentsService.delete).toHaveBeenCalledWith('a1', 't1', {
        userId: 'u1',
        roles: ['teacher'],
      });
    });
  });

  describe('updateStatus', () => {
    it('should update assessment status', async () => {
      controller['assessmentsService'].updateStatus = jest
        .fn()
        .mockResolvedValue({ status: 'published' });
      const req = { user: { sub: 'u1', tenant_id: 't1' } };
      const result = await controller.updateStatus(
        'a1',
        { status: 'published' },
        req,
      );
      expect(result).toEqual({ status: 'published' });
    });
  });

  describe('delete assessment (lines 98-99)', () => {
    it('should call service', async () => {
      mockAssessmentsService.delete = jest.fn().mockResolvedValue({});
      await controller.remove('a1', {
        user: { sub: 'u1', tenant_id: 't1' },
      } as any);
      expect(mockAssessmentsService.delete).toHaveBeenCalledWith(
        'a1',
        't1',
        expect.objectContaining({ userId: 'u1' }),
      );
    });
  });

  // ========== FALSY TENANT/SUB ==========
  // Every tenant-addressed route resolves the tenant through requireTenantId
  // before AssessmentsService (service_role Prisma). `create` names no
  // tenant: it forwards only the subject and roles, and the service resolves
  // the tenant server-side (R8-03, authorizeAssessmentCreate).
  const assessmentId = '00000000-0000-0000-0000-000000000001';
  const falsyTenant: AuthenticatedRequest = {
    user: { sub: '', tenant_id: '' },
    userRoles: ['teacher'],
  };
  const falsyListTenant = {
    user: { sub: '', userId: '', tenant_id: '' },
    userRoles: ['teacher'],
  } as AssessmentListReadRequest;
  it.each<[string, () => unknown]>([
    [
      'findAll',
      () =>
        readController.findAll('', '', '', '', '', 100, '', falsyListTenant),
    ],
    ['findOne', () => readController.findOne(assessmentId, falsyTenant)],
    [
      'getStatistics',
      () => readController.getStatistics(assessmentId, falsyTenant),
    ],
    [
      'findGrades',
      () => readController.findGrades(assessmentId, 100, '', falsyTenant),
    ],
    [
      'update',
      () => controller.update(assessmentId, { name: 'Quiz' }, falsyTenant),
    ],
    [
      'updateStatus',
      () =>
        controller.updateStatus(assessmentId, { status: 'draft' }, falsyTenant),
    ],
    ['remove', () => controller.remove(assessmentId, falsyTenant)],
  ])(
    '%s — falsy tenant/sub is 403 Tenant context required and never reaches the service',
    (_route, call) => {
      expect(call).toThrow(new ForbiddenException('Tenant context required'));
      for (const fn of Object.values(mockAssessmentsService)) {
        expect(fn).not.toHaveBeenCalled();
      }
    },
  );

  it('create — falsy tenant/sub forwards only the subject and roles; the service resolves the tenant', async () => {
    mockAssessmentsService.create.mockRejectedValue(
      new ForbiddenException('No profile'),
    );
    const dto: CreateAssessmentDto = {
      name: 'Quiz 1',
      type: AssessmentType.QUIZ,
    };
    await expect(controller.create(dto, falsyTenant)).rejects.toThrow(
      ForbiddenException,
    );
    expect(mockAssessmentsService.create).toHaveBeenCalledTimes(1);
    expect(mockAssessmentsService.create).toHaveBeenCalledWith(dto, '', [
      'teacher',
    ]);
  });
});

/**
 * BPB-LMS-QUIZ-MODEL D4 joined journey (features/feature-71-lms-quiz-model.md, Test
 * Coverage Map): each case drives the LmsQuizModel, LmsQuizKeys and LmsQuizAttempts controllers behind the real global pipes
 * and asserts every sentence of its Gherkin scenario.
 */
describe('BPB-LMS-QUIZ-MODEL D4 joined journey', () => {
  it('BP-BLUEPRINT-0642-AC-001: Create a quiz with no audience anchor or a cross-school class and subject', () =>
    ac0642(controllerDriver));
  it('BP-BLUEPRINT-0644-AC-001: Use a matching question with multiple-choice options and fractional totals that exceed the maximum', () =>
    ac0644(controllerDriver));
  it('BP-BLUEPRINT-0648-AC-001: Reorder and race answer saves, kill the app and reconnect at the deadline', () =>
    ac0648(controllerDriver));
  it('BP-BLUEPRINT-0649-AC-001: Race attempt creation using a caller-selected attempt number', () =>
    ac0649(controllerDriver));
});
// BPB-LMS-QUIZ-JOURNEY D4 anchor (features/feature-70-lms-quiz-journey.md, Test Coverage Map):
// the joined journey through LmsQuizJourneyAttemptController (learner routes) and the staff
// reconcile route, each wired to the real services over a stateful world.
describe('BPB-LMS-QUIZ-JOURNEY D4 joined journey', () => {
  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
    });
    jest.setSystemTime(T0);
  });
  afterEach(() => jest.useRealTimers());

  it('BP-BLUEPRINT-0658-AC-001: Roll the device clock backward and disconnect during a timed quiz', async () => {
    const world = timedQuizWorld();
    const attemptService = new LmsQuizJourneyAttemptService(
      world.prisma,
      world.p.accommodations,
      world.p.grants,
    );
    const answerService = new LmsQuizJourneyAnswerService(
      world.prisma,
      world.p.answers,
    );
    const learnerRoutes = new LmsQuizJourneyAttemptController(
      attemptService,
      answerService,
    );
    const staffRoutes = new LmsQuizJourneyController(
      new LmsQuizJourneyPublishService(
        world.prisma,
        world.p.drafts,
        world.p.grants,
      ),
      new LmsQuizJourneyReadService(world.prisma, world.p.grants),
      new LmsQuizJourneyStaffService(world.prisma, world.p.grants),
    );
    const req = (userId: string): LmsQuizJourneyRequest => ({
      user: { sub: userId, tenant_id: TENANT },
      organizationScope: SCOPE,
    });
    const key = (intentId: string) => `key-${intentId}`;
    const api: LmsAttemptJourneyApi = {
      start: (userId, version, intentId) =>
        learnerRoutes.start(
          req(userId),
          QUIZ,
          { organization_id: SCHOOL, intent_id: intentId, version },
          key(intentId),
        ),
      // PUT attempts/:id/answers/:questionId and GET attempts/:id belong to feature 71
      // (OP-DEDUP-QUIZ); the feature 70 timed save/read services are driven exactly as
      // the removed duplicate handlers drove them, key check included.
      save: (
        userId,
        attemptId,
        questionId,
        sequence,
        response,
        clientElapsedMs,
      ) => {
        const r = req(userId);
        requireLmsIdempotencyKey(key(`${attemptId}-${sequence}`));
        return answerService.save(
          requireActorId(r.user.sub),
          attemptId,
          questionId,
          {
            organization_id: SCHOOL,
            sequence,
            response,
            ...(clientElapsedMs === undefined
              ? {}
              : { client_elapsed_ms: clientElapsedMs }),
          },
          r.organizationScope,
          requireTenantId(r.user.tenant_id),
        );
      },
      submit: (userId, attemptId, intentId, clientReportedAt) =>
        learnerRoutes.submit(
          req(userId),
          attemptId,
          {
            organization_id: SCHOOL,
            intent_id: intentId,
            ...(clientReportedAt
              ? { client_reported_at: clientReportedAt }
              : {}),
          },
          key(intentId),
        ),
      get: (userId, attemptId) => {
        const r = req(userId);
        return attemptService.get(
          requireActorId(r.user.sub),
          attemptId,
          SCHOOL,
          r.organizationScope,
          requireTenantId(r.user.tenant_id),
        );
      },
      reconcile: (staffId, attemptId, intentId) =>
        staffRoutes.reconcile(
          req(staffId),
          attemptId,
          { organization_id: SCHOOL, intent_id: intentId },
          key(intentId),
        ),
    };
    await runClockBackDisconnectScenario(world, api);

    // Joined journey: a mutation without an Idempotency-Key is refused at the route before any read.
    const reads = world.tx.lms_attempt_timing.findFirst.mock.calls.length;
    expect(() =>
      learnerRoutes.submit(
        req('55555555-5555-4555-8555-555555555555'),
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        {
          organization_id: SCHOOL,
          intent_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        },
      ),
    ).toThrow('Idempotency-Key header is required');
    expect(world.tx.lms_attempt_timing.findFirst.mock.calls.length).toBe(reads);
  });
});
