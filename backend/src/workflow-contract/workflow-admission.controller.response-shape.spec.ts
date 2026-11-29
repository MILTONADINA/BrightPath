import { Test } from '@nestjs/testing';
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
  TENANT,
  createAdmissionPrismaFake,
} from './workflow-admission.spec-helper';

/** INV-CONTRACT-023: the admissions list publishes `WorkflowAdmissionPage`. */
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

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
      await service.evaluateDeclaration(ACTOR, TENANT, SCOPE, {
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
    const first = await service.list(TENANT, SCOPE, { limit: 1 });
    const last = await service.list(TENANT, SCOPE, {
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
