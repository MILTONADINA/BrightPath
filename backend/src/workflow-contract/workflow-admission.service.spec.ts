import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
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

const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const HAPPY_PATH: WorkflowOutcomeDeclarationDto = {
  intent_id: INTENT_A,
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
    const view = await service.evaluateDeclaration(
      ACTOR,
      TENANT,
      SCOPE,
      HAPPY_PATH,
    );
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
    const view = await service.evaluateDeclaration(ACTOR, TENANT, SCOPE, {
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
    const admitted = await service.evaluateEntry(ACTOR, TENANT, SCOPE, {
      intent_id: INTENT_A,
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
    const restricted = await service.evaluateEntry(ACTOR, TENANT, SCOPE, {
      intent_id: INTENT_B,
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
    const refused = await service.evaluateDeclaration(
      ACTOR,
      TENANT,
      SCOPE,
      HAPPY_PATH,
    );
    expect(refused.unapproved_elements).toEqual([
      { kind: 'actor', name: 'registrar' },
      { kind: 'threshold', name: '80_percent' },
    ]);
    expect(refused.missing_owning_row).toBe(true);

    const viaRow = await service.evaluateDeclaration(ACTOR, TENANT, SCOPE, {
      intent_id: INTENT_B,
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
      service.evaluateEntry(ACTOR, TENANT, SCOPE, {
        intent_id: INTENT_A,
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
    const first = await service.evaluateDeclaration(
      ACTOR,
      TENANT,
      SCOPE,
      HAPPY_PATH,
    );
    // Same content, reordered and padded: the semantic digest is unchanged.
    const replay = await service.evaluateDeclaration(ACTOR, TENANT, SCOPE, {
      ...HAPPY_PATH,
      actors: ['registrar', 'registrar'],
    });
    expect(replay.id).toBe(first.id);
    expect(state.admissions).toHaveLength(1);
    expect(state.audits).toHaveLength(1);

    await expect(
      service.evaluateDeclaration(ACTOR, TENANT, SCOPE, {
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
    await expect(
      service.evaluateDeclaration(ACTOR, TENANT, SCOPE, HAPPY_PATH),
    ).rejects.toThrow('audit down');
    expect(state.admissions).toHaveLength(0);

    state.failAudit = false;
    await service.evaluateDeclaration(ACTOR, TENANT, SCOPE, HAPPY_PATH);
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

  it('FR-001 files the evaluation under the caller school only: wrong school, wrong tenant and an unscoped caller are refused', async () => {
    const { service, state } = await build();
    await expect(
      service.evaluateDeclaration(ACTOR, TENANT, SCOPE, {
        ...HAPPY_PATH,
        organization_id: SIBLING,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const wideScope = { tenantWide: true, organizationIds: [] };
    await expect(
      service.evaluateDeclaration(ACTOR, TENANT, wideScope, {
        ...HAPPY_PATH,
        organization_id: OTHER_TENANT_SCHOOL,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.evaluateDeclaration(ACTOR, TENANT, wideScope, HAPPY_PATH),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.evaluateDeclaration(
        ACTOR,
        TENANT,
        { tenantWide: false, organizationIds: [SCHOOL, SIBLING] },
        HAPPY_PATH,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(state.admissions).toHaveLength(0);

    // A tenant-wide caller may name any school of its OWN tenant.
    const view = await service.evaluateDeclaration(ACTOR, TENANT, wideScope, {
      ...HAPPY_PATH,
      organization_id: SIBLING,
    });
    expect(view.organization_id).toBe(SIBLING);
  });

  it('FR-001 lists only the tenant and school of the caller, newest first, in pages of at most 100', async () => {
    const { service, state } = await build();
    await service.evaluateDeclaration(ACTOR, TENANT, SCOPE, HAPPY_PATH);
    await service.evaluateDeclaration(ACTOR, TENANT, SCOPE, {
      ...HAPPY_PATH,
      intent_id: INTENT_B,
      declaration_id: 'second',
    });
    // Another school of the tenant, and another tenant's school.
    const sibling = { tenantWide: false, organizationIds: [SIBLING] };
    await service.evaluateDeclaration(ACTOR, TENANT, sibling, HAPPY_PATH);
    const otherTenant = {
      tenantWide: false,
      organizationIds: [OTHER_TENANT_SCHOOL],
    };
    await service.evaluateDeclaration(
      ACTOR,
      OTHER_TENANT,
      otherTenant,
      HAPPY_PATH,
    );

    const page = await service.list(TENANT, SCOPE, { limit: 1 });
    expect(page.data.map((v) => v.declaration_id)).toEqual(['second']);
    expect(page.meta).toMatchObject({ limit: 1, hasMore: true });
    const next = await service.list(TENANT, SCOPE, {
      limit: 1,
      cursor: page.meta.nextCursor ?? '',
    });
    expect(next.data.map((v) => v.declaration_id)).toEqual(['happy-path']);
    expect(next.meta.hasMore).toBe(false);

    const refusedOnly = await service.list(TENANT, SCOPE, {
      verdict: 'admitted_spec_only',
    });
    expect(refusedOnly.data).toEqual([]);
    const capped = await service.list(TENANT, SCOPE, { limit: 500 });
    expect(capped.meta.limit).toBe(100);
    for (const where of state.findManyArgs) {
      expect(where).toHaveProperty('tenant_id');
      expect(where).toHaveProperty('organization_id');
    }
    await expect(
      service.list(TENANT, SCOPE, { cursor: 'not-a-cursor' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.list(TENANT, { tenantWide: false, organizationIds: [] }, {}),
    ).resolves.toMatchObject({ data: [] });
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
