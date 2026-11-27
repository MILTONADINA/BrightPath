import {
  Controller,
  INestApplication,
  Post,
  SetMetadata,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AttendancePolicyController } from '../attendance/attendance-policy.controller';
import { AttendancePolicyService } from '../attendance/attendance-policy.service';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { WORKFLOW_TRANSITION_KEY } from './decorators/workflow-transition.decorator';
import { ErrorCode } from './errors/error-codes';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import {
  decideWorkflowBinding,
  decideWorkflowTransition,
  deriveWorkflowAcceptanceCases,
  detectWorkflowClientModelDivergence,
  detectWorkflowDiagramDivergence,
  evaluateWorkflowOutcomeAdmission,
  projectWorkflowClientModel,
  renderWorkflowDiagram,
  workflowDeclarationForEntry,
} from './graph-workflow-contract-policy-helper';
import { WORKFLOW_APPROVED_ATOMIC_ROWS } from './workflow-contract/workflow-contract.approved-rows';
import { buildWorkflowTransitionContract } from './workflow-contract/workflow-contract.builder';
import {
  checkWorkflowAcceptanceCoverage,
  workflowContractWithout,
} from './workflow-contract/workflow-contract.derive';
import {
  PUBLISHED_WORKFLOW_CONTRACT as CONTRACT,
  WORKFLOW_PUBLISHED_CONTRACT_VERSIONS as PUBLISHED,
  WORKFLOW_TRANSITION_IDS,
} from './workflow-contract/workflow-contract.registry';
import { WorkflowTransitionService } from './workflow-contract/workflow-transition.service';
import { WorkflowTransitionGuard } from './guards/workflow-transition.guard';

const ID = WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH;
const ROUTE =
  '/attendance/policies/7f1c2a6e-3b4d-4f5a-8c9d-0123456789ab/publish';
const BODY = { intent_id: '2b6f0cc9-8a3e-4d37-9a0d-3d8b1d1f6c11' };
/** The acceptance anchors: one per shipped transition (SC-001). */
const ANCHORED = [ID];

async function appWith(
  contractHook?: (service: WorkflowTransitionService) => void,
) {
  const publish = jest.fn().mockResolvedValue({ id: 'published-1' });
  const moduleRef = await Test.createTestingModule({
    controllers: [AttendancePolicyController],
    providers: [
      { provide: AttendancePolicyService, useValue: { publish } },
      WorkflowTransitionService,
      { provide: APP_GUARD, useClass: WorkflowTransitionGuard },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: {
        switchToHttp: () => { getRequest: () => Record<string, unknown> };
      }) => {
        const req = context.switchToHttp().getRequest();
        req.user = { sub: 'actor-1', tenant_id: 'tenant-1' };
        req.organizationScope = {
          tenantWide: false,
          organizationIds: ['school-1'],
        };
        return true;
      },
    })
    // The controller's authority guard is the role-grant guard (OWNER-GRANT-001);
    // this suite proves the workflow-transition guard, so authority is stubbed.
    .overrideGuard(SchoolCapabilityGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = moduleRef.createNestApplication();
  contractHook?.(moduleRef.get(WorkflowTransitionService));
  await app.init();
  return { app, publish };
}

describe('Graph workflow-contract acceptance', () => {
  const original = process.env.NODE_ENV;
  let app: INestApplication;
  let publish: jest.Mock;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    ({ app, publish } = await appWith());
  });
  afterEach(async () => {
    process.env.NODE_ENV = original;
    await app.close();
  });

  it('BP-BLUEPRINT-0464-AC-001 refuses a happy-path declaration containing an unapproved actor or threshold and names each gap', () => {
    const refused = evaluateWorkflowOutcomeAdmission(
      {
        declaration_id: 'happy-path',
        owning_requirement_id: null,
        actors: ['registrar'],
        thresholds: ['80_percent'],
        providers: [],
        sanctions: [],
        schedules: [],
      },
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(refused.verdict).toBe('refused');
    expect(refused.unapproved_elements).toEqual([
      { kind: 'actor', name: 'registrar' },
      { kind: 'threshold', name: '80_percent' },
    ]);
    expect(refused.missing_owning_row).toBe(true);
    const sameContent = evaluateWorkflowOutcomeAdmission(
      workflowDeclarationForEntry(CONTRACT.transitions[0]),
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(sameContent).toMatchObject({
      verdict: 'admitted_spec_only',
      enabled_in_profiles: [],
      signed_decision: 'absent',
    });
  });

  it('BP-BLUEPRINT-0465-AC-001 refuses a transition removed from the contract in backend, generated client and acceptance', async () => {
    // Present: the real route runs the handler.
    await request(app.getHttpServer()).post(ROUTE).send(BODY).expect(201);
    expect(publish).toHaveBeenCalledTimes(1);

    // Removed from the contract: all three derived consumers refuse it.
    const removed = workflowContractWithout(
      CONTRACT,
      ID,
      buildWorkflowTransitionContract,
    );
    expect(decideWorkflowBinding(removed, PUBLISHED, ID)).toMatchObject({
      ok: false,
      code: 'WORKFLOW.TRANSITION.UNKNOWN',
    });
    expect(projectWorkflowClientModel(removed).operations).toEqual([]);
    expect(checkWorkflowAcceptanceCoverage(ANCHORED, removed)).toEqual([
      `anchor_without_entry:${ID}`,
    ]);
    expect(checkWorkflowAcceptanceCoverage(ANCHORED, CONTRACT)).toEqual([]);
    expect(
      deriveWorkflowAcceptanceCases(CONTRACT).map((c) => c.transition_id),
    ).toEqual(ANCHORED);
  });

  it('US-94.2 a handler still bound to a removed transition answers the typed unknown-transition refusal, never a 404', async () => {
    @Controller('stale-client')
    class StaleBoundController {
      @Post('call')
      @SetMetadata(WORKFLOW_TRANSITION_KEY, 'attendance_policy.removed')
      call() {
        return { reached: true };
      }
    }
    const moduleRef = await Test.createTestingModule({
      controllers: [StaleBoundController],
      providers: [
        WorkflowTransitionService,
        { provide: APP_GUARD, useClass: WorkflowTransitionGuard },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    }).compile();
    const staleApp = moduleRef.createNestApplication();
    await staleApp.init();
    const res = await request(staleApp.getHttpServer())
      .post('/stale-client/call')
      .send({})
      .expect(422);
    expect(res.body.error.code).toBe(ErrorCode.WORKFLOW_TRANSITION_UNKNOWN);
    expect(JSON.stringify(res.body)).not.toContain('reached');
    await staleApp.close();
  });

  it('BP-BLUEPRINT-0466-AC-001 rejects unknown transition or version and ignores a mutated client-only diagram', async () => {
    const res = await request(app.getHttpServer())
      .post(ROUTE)
      .set('x-workflow-contract-version', '999')
      .send(BODY)
      .expect(422);
    // Only the versioned typed-envelope fields leave; never `details`.
    expect(res.body.error).toMatchObject({
      code: 'WORKFLOW.VERSION.UNKNOWN',
      message: 'This action is no longer available.',
    });
    expect(Object.keys(res.body.error).sort()).toEqual([
      'client_transition',
      'code',
      'correlation_id',
      'envelope_version',
      'message',
      'message_key',
      'next_action',
      'reconciliation',
      'request_id',
      'retryability',
      'retryable',
      'user_key',
    ]);
    expect(JSON.stringify(res.body)).not.toMatch(
      /draft|published|superseded|tenant-1|actor-1/,
    );
    expect(publish).not.toHaveBeenCalled();

    // A pinned published version is only a pin; the handler still runs.
    await request(app.getHttpServer())
      .post(ROUTE)
      .set('x-workflow-contract-version', '1')
      .send(BODY)
      .expect(201);

    // A forged transition id is not read from the request at all.
    await request(app.getHttpServer())
      .post(ROUTE)
      .set('x-workflow-transition', 'forged.transition')
      .send({ ...BODY, transition_id: 'forged.transition' })
      .expect(201);

    // Editing the client-only diagram or model changes nothing the server accepts.
    const edited = `${renderWorkflowDiagram(CONTRACT)}  published --> draft: forged\n`;
    expect(detectWorkflowDiagramDivergence(edited, CONTRACT)).toBe(true);
    const model = projectWorkflowClientModel(CONTRACT);
    const forged = {
      ...model,
      operations: [
        ...model.operations,
        { ...model.operations[0], transition_id: 'forged.transition' },
      ],
    };
    expect(detectWorkflowClientModelDivergence(forged, CONTRACT)).toEqual([
      'extra_operation:forged.transition',
    ]);
    expect(
      decideWorkflowTransition(CONTRACT, PUBLISHED, {
        transition_id: 'forged.transition',
        current_state: 'draft',
        current_version: 1,
        base_version: 1,
      }),
    ).toMatchObject({ ok: false, code: 'WORKFLOW.TRANSITION.UNKNOWN' });
  });

  it('FR-003 a production runtime refuses the bound operation with the release-authority response even for a published contract entry', async () => {
    process.env.NODE_ENV = 'production';
    const res = await request(app.getHttpServer())
      .post(ROUTE)
      .send(BODY)
      .expect(503);
    expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(publish).not.toHaveBeenCalled();
  });
});
