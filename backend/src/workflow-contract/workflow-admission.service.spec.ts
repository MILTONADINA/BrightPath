import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { WORKFLOW_TRANSITION_IDS } from '../common/workflow-contract/workflow-contract.registry';
import {
  WorkflowOutcomeDeclarationDto,
  WorkflowUnapprovedElementDto,
} from './dto/workflow-outcome-admission.dto';
import { parseUnapprovedElements } from './workflow-admission-record.helper';
import { WorkflowAdmissionService } from './workflow-admission.service';
import {
  ACTOR,
  createAdmissionPrismaFake,
  INTENT_A,
  INTENT_B,
  OTHER_TENANT,
  OTHER_TENANT_SCHOOL,
  SCHOOL,
  SIBLING,
  TENANT,
} from './workflow-admission.spec-helper';
import { WORKFLOW_ELEMENT_KINDS } from './workflow-outcome-admission.helper';

jest.mock('./workflow-operator.helper', () => ({
  ...jest.requireActual('./workflow-operator.helper'),
  // The live duty and second factor are proven through the real route in
  // workflow-operator.app.repo-contract.test.ts.
  requireStillOperator: jest.fn().mockResolvedValue(undefined),
}));

const BY = { actorId: ACTOR, sessionId: 'session-1' };
const HAPPY_PATH: WorkflowOutcomeDeclarationDto = {
  intent_id: INTENT_A,
  organization_id: SCHOOL,
  declaration_id: 'happy-path',
  owning_requirement_id: null,
  actors: ['registrar'],
  thresholds: ['80_percent'],
  providers: [],
  sanctions: [],
  schedules: [],
};

async function build() {
  const fake = createAdmissionPrismaFake();
  const moduleRef = await Test.createTestingModule({
    providers: [
      WorkflowAdmissionService,
      WorkflowTransitionService,
      { provide: OPERATOR_ROSTER_SOURCE, useValue: {} },
      { provide: OPERATOR_ROSTER_MARK, useValue: {} },
      { provide: PrismaService, useValue: fake.prisma },
    ],
  }).compile();
  return { ...fake, service: moduleRef.get(WorkflowAdmissionService) };
}

describe('WorkflowAdmissionService', () => {
  const original = process.env.NODE_ENV;
  beforeEach(() => {
    process.env.NODE_ENV = 'test';
  });
  afterEach(() => {
    process.env.NODE_ENV = original;
  });

  it('FR-001 treats a happy-path declaration as no outcome: refused, recorded, no owning row', async () => {
    const { service, state } = await build();
    const view = await service.evaluateDeclaration(BY, HAPPY_PATH);
    expect(view).toMatchObject({
      verdict: 'refused',
      missing_owning_row: true,
      owning_requirement_id: null,
      organization_id: SCHOOL,
      reachable: false,
      enabled_in_profiles: [],
    });
    expect(state.admissions).toHaveLength(1);
    expect(state.admissions[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      evaluated_by: ACTOR,
    });
  });

  it('FR-002 names every unapproved actor, threshold, provider, sanction and schedule and enables nothing', async () => {
    const { service } = await build();
    const view = await service.evaluateDeclaration(BY, {
      ...HAPPY_PATH,
      owning_requirement_id: 'BP-ATTENDANCE-POLICY-001',
      actors: ['attendance.policy.publish', 'registrar'],
      providers: ['sms-gateway'],
      sanctions: ['suspension'],
      schedules: ['daily-0800'],
    });
    expect(view.verdict).toBe('refused');
    expect(view.missing_owning_row).toBe(false);
    expect(view.unapproved_elements).toEqual([
      { kind: 'actor', name: 'registrar' },
      { kind: 'threshold', name: '80_percent' },
      { kind: 'provider', name: 'sms-gateway' },
      { kind: 'sanction', name: 'suspension' },
      { kind: 'schedule', name: 'daily-0800' },
    ]);
    expect(view.reachability_reason).toBe('declaration_refused');
    expect(view.reachable).toBe(false);
  });

  it('FR-003 keeps release authority an additional condition: an admitted outcome stays unreachable and a restricted runtime says so', async () => {
    const { service, state } = await build();
    const admitted = await service.evaluateEntry(BY, {
      intent_id: INTENT_A,
      organization_id: SCHOOL,
      subject_transition_id: WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH,
    });
    expect(admitted).toMatchObject({
      verdict: 'admitted_spec_only',
      reachable: false,
      reachability_reason: 'no_profile_enables_outcome',
      signed_decision: 'absent',
      enabled_in_profiles: [],
    });

    process.env.NODE_ENV = 'production';
    const restricted = await service.evaluateEntry(BY, {
      intent_id: INTENT_B,
      organization_id: SCHOOL,
      subject_transition_id: WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH,
    });
    expect(restricted.reachability_reason).toBe(
      'release_authority_unavailable',
    );
    expect(restricted.reachable).toBe(false);
    expect(state.admissions.every((row) => row.reachable === false)).toBe(true);
  });

  it('US-94.1 refuses an unapproved actor and threshold with both gaps named, and admits the same content only through its approved row', async () => {
    const { service } = await build();
    const refused = await service.evaluateDeclaration(BY, HAPPY_PATH);
    expect(refused.unapproved_elements).toEqual([
      { kind: 'actor', name: 'registrar' },
      { kind: 'threshold', name: '80_percent' },
    ]);
    expect(refused.missing_owning_row).toBe(true);

    const viaRow = await service.evaluateDeclaration(BY, {
      intent_id: INTENT_B,
      organization_id: SCHOOL,
      declaration_id: 'attendance-policy-publish',
      owning_requirement_id: 'BP-ATTENDANCE-POLICY-001',
      actors: ['attendance.policy.publish'],
      thresholds: [],
      providers: [],
      sanctions: [],
      schedules: [],
    });
    expect(viaRow).toMatchObject({
      verdict: 'admitted_spec_only',
      owning_requirement_id: 'BP-ATTENDANCE-POLICY-001',
      unapproved_elements: [],
    });
  });

  it('FR-001 answers an unknown subject entry with WORKFLOW.TRANSITION.UNKNOWN and writes nothing', async () => {
    const { service, state } = await build();
    await expect(
      service.evaluateEntry(BY, {
        intent_id: INTENT_A,
        organization_id: SCHOOL,
        subject_transition_id: 'attendance_policy.removed',
      }),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.WORKFLOW_TRANSITION_UNKNOWN },
    });
    expect(state.admissions).toHaveLength(0);
    expect(state.audits).toHaveLength(0);
  });

  it('FR-002 replays the same intent as the same record and refuses a different request on that intent', async () => {
    const { service, state } = await build();
    const first = await service.evaluateDeclaration(BY, HAPPY_PATH);
    // Same content, reordered and padded: the semantic digest is unchanged.
    const replay = await service.evaluateDeclaration(BY, {
      ...HAPPY_PATH,
      actors: ['registrar', 'registrar'],
    });
    expect(replay.id).toBe(first.id);
    expect(state.admissions).toHaveLength(1);
    expect(state.audits).toHaveLength(1);

    await expect(
      service.evaluateDeclaration(BY, {
        ...HAPPY_PATH,
        thresholds: ['50_percent'],
      }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      status: 409,
    });
    expect(state.admissions).toHaveLength(1);
  });

  it('FR-002 writes the record and its audit row in one transaction: an audit failure leaves no admission', async () => {
    const { service, state } = await build();
    state.failAudit = true;
    await expect(service.evaluateDeclaration(BY, HAPPY_PATH)).rejects.toThrow(
      'audit down',
    );
    expect(state.admissions).toHaveLength(0);

    state.failAudit = false;
    await service.evaluateDeclaration(BY, HAPPY_PATH);
    expect(state.audits).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: ACTOR,
        action: 'workflow.outcome_admission.evaluated',
        changes: expect.objectContaining({
          verdict: 'refused',
          unapproved_count: 2,
        }),
      }),
    ]);
    // Ids and counts only: the declaration's names never reach the audit row.
    expect(JSON.stringify(state.audits)).not.toContain('registrar');
  });

  it('FR-001 files the evaluation under the picked school and its stored tenant; an unknown school writes nothing', async () => {
    const { service, state } = await build();
    await expect(
      service.evaluateDeclaration(BY, {
        ...HAPPY_PATH,
        organization_id: '70000000-0000-4000-8000-0000000000ff',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(state.admissions).toHaveLength(0);
    await service.evaluateDeclaration(BY, {
      ...HAPPY_PATH,
      organization_id: OTHER_TENANT_SCHOOL,
    });
    expect(state.admissions[0]).toMatchObject({
      tenant_id: OTHER_TENANT,
      organization_id: OTHER_TENANT_SCHOOL,
    });
  });

  it('FR-002 refuses the same intent from another person or for another school', async () => {
    const { service, state } = await build();
    await service.evaluateDeclaration(BY, HAPPY_PATH);
    for (const [by, organization_id] of [
      [{ ...BY, actorId: TENANT }, SCHOOL],
      [BY, SIBLING],
    ] as const) {
      await expect(
        service.evaluateDeclaration(by, { ...HAPPY_PATH, organization_id }),
      ).rejects.toMatchObject({ status: 409 });
    }
    expect(state.admissions).toHaveLength(1);
  });

  it('FR-001 lists only the picked school, newest first, in pages of at most 100', async () => {
    const { service, state } = await build();
    await service.evaluateDeclaration(BY, HAPPY_PATH);
    await service.evaluateDeclaration(BY, {
      ...HAPPY_PATH,
      intent_id: INTENT_B,
      declaration_id: 'second',
    });
    const at = { organization_id: SCHOOL };
    const page = await service.list({ ...at, limit: 1 });
    expect(page.data.map((v) => v.declaration_id)).toEqual(['second']);
    expect(page.meta).toMatchObject({ limit: 1, hasMore: true });
    const next = await service.list({
      ...at,
      limit: 1,
      cursor: page.meta.nextCursor ?? '',
    });
    expect(next.data.map((v) => v.declaration_id)).toEqual(['happy-path']);
    expect(next.meta.hasMore).toBe(false);
    expect(
      (await service.list({ ...at, verdict: 'admitted_spec_only' })).data,
    ).toEqual([]);
    expect((await service.list({ organization_id: SIBLING })).data).toEqual([]);
    expect((await service.list({ ...at, limit: 500 })).meta.limit).toBe(100);
    for (const where of state.findManyArgs) {
      expect(where).toHaveProperty('tenant_id');
      expect(where).toHaveProperty('organization_id');
    }
    await expect(
      service.list({ ...at, cursor: 'not-a-cursor' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('FR-002 reads kinds through the closed element-kind list and rejects any other kind', async () => {
    expect(
      parseUnapprovedElements([
        { kind: 'actor', name: 'a' },
        { kind: 'wildcard', name: 'b' },
        'junk',
        { kind: 'provider', name: 7 },
      ]),
    ).toEqual([{ kind: 'actor', name: 'a' }]);
    expect(parseUnapprovedElements(null)).toEqual([]);
    for (const kind of WORKFLOW_ELEMENT_KINDS) {
      const ok = plainToInstance(WorkflowUnapprovedElementDto, {
        kind,
        name: 'x',
      });
      expect(await validate(ok)).toEqual([]);
    }
    const bad = plainToInstance(WorkflowUnapprovedElementDto, {
      kind: 'wildcard',
      name: 'x',
    });
    expect(await validate(bad)).not.toEqual([]);
  });
});
