import { Test } from '@nestjs/testing';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { PrismaService } from '../prisma/prisma.service';
import { WorkflowAdmissionController } from './workflow-admission.controller';
import { WorkflowAdmissionService } from './workflow-admission.service';
import {
  ACTOR,
  INTENT_A,
  INTENT_B,
  SCHOOL,
  createAdmissionPrismaFake,
} from './workflow-admission.spec-helper';

/** INV-CONTRACT-023: the admissions list publishes `WorkflowAdmissionPage`. */
jest.mock('./workflow-operator.helper', () => ({
  ...jest.requireActual('./workflow-operator.helper'),
  // The live duty and second factor are proven through the real route in
  // workflow-operator.app.repo-contract.test.ts.
  requireStillOperator: jest.fn().mockResolvedValue(undefined),
}));

const BY = { actorId: ACTOR, sessionId: 'session-1' };
const AT = { organization_id: SCHOOL };

describe('INV-CONTRACT-023 workflow admissions list response matches its published DTO', () => {
  const original = process.env.NODE_ENV;
  beforeEach(() => {
    process.env.NODE_ENV = 'test';
  });
  afterEach(() => {
    process.env.NODE_ENV = original;
  });

  it('list: a page with a cursor and the last page, over recorded admissions', async () => {
    const fake = createAdmissionPrismaFake();
    const moduleRef = await Test.createTestingModule({
      providers: [
        WorkflowAdmissionService,
        WorkflowTransitionService,
        { provide: OPERATOR_ROSTER_SOURCE, useValue: {} },
        { provide: OPERATOR_ROSTER_MARK, useValue: {} },
        {
          provide: PrismaService,
          useValue: selectHonouringPrisma(fake.prisma),
        },
      ],
    }).compile();
    const service = moduleRef.get(WorkflowAdmissionService);
    for (const [intent_id, declaration_id] of [
      [INTENT_A, 'happy-path'],
      [INTENT_B, 'second-path'],
    ]) {
      await service.evaluateDeclaration(BY, {
        ...AT,
        intent_id,
        declaration_id,
        owning_requirement_id: null,
        actors: ['registrar'],
        thresholds: ['80_percent'],
        providers: [],
        sanctions: [],
        schedules: [],
      });
    }
    const first = await service.list({ ...AT, limit: 1 });
    const last = await service.list({
      ...AT,
      limit: 1,
      cursor: first.meta.nextCursor ?? undefined,
    });
    expect([
      first.meta.hasMore,
      last.meta.hasMore,
      last.meta.nextCursor,
    ]).toEqual([true, false, null]);
    expect(first.data[0].unapproved_elements.length).toBeGreaterThan(0);
    expect(
      [first, last].flatMap((page) =>
        routeResponseMismatches(WorkflowAdmissionController, 'list', page),
      ),
    ).toEqual([]);
  });
});
