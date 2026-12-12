// Row US-94.3 (feature 94, BP-BLUEPRINT-0466-AC-001) on the one bound route,
// POST attendance/policies/:id/publish. Guards asserted: publish admits the
// transition against the AUTHORITATIVE row state and version (never a request
// field); an unknown transition throws WORKFLOW.TRANSITION.UNKNOWN before any
// write; under the report_only entry a stale base_version is logged and the
// publish still commits with its TransitionRecord in the same transaction; a
// row outside the caller tenant or school is not found and nothing is written.
import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideWorkflowTransition } from '../common/graph-workflow-contract-policy-helper';
import {
  PUBLISHED_WORKFLOW_CONTRACT,
  WORKFLOW_PUBLISHED_CONTRACT_VERSIONS,
  WORKFLOW_TRANSITION_IDS,
} from '../common/workflow-contract/workflow-contract.registry';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { PrismaService } from '../prisma/prisma.service';
import { AttendancePolicyService } from './attendance-policy.service';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { PublishPolicyDto } from './dto/attendance-policy.dto';
import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('./attendance-organization-scope.helper', () => ({
  ...jest.requireActual('./attendance-organization-scope.helper'),
  resolveAttendanceScope: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] as string[] };
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const VERSION = '55555555-5555-4555-8555-555555555555';
const DRAFT_INTENT = '66666666-6666-4666-8666-666666666666';
const PUBLISH_INTENT = '77777777-7777-4777-8777-777777777777';
const PUBLISH = WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH;

const policyRow = (overrides: Record<string, unknown> = {}) => ({
  id: VERSION,
  version_no: 3,
  status: 'draft',
  configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] },
  published_by: null,
  published_at: null,
  created_at: new Date('2026-11-10T06:00:00Z'),
  draft_intent_id: DRAFT_INTENT,
  publish_intent_id: null,
  ...overrides,
});

const publishedRow = () =>
  policyRow({
    status: 'published',
    published_by: ACTOR,
    published_at: new Date('2026-11-12T08:00:00Z'),
    publish_intent_id: PUBLISH_INTENT,
  });

describe('US-94.3 attendance policy publish is admitted against the contract', () => {
  let service: AttendancePolicyService;
  let transitions: WorkflowTransitionService;
  let warnings: string[];
  const prisma = {
    attendance_policy_versions: { findFirst: jest.fn() },
    transition_records: { findFirst: jest.fn(), create: jest.fn() },
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    ...auditFactsTableFake(),
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    warnings = [];
    jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation((m: unknown) => void warnings.push(String(m)));
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendancePolicyService,
        WorkflowTransitionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AttendancePolicyService);
    transitions = module.get(WorkflowTransitionService);
    prisma.$transaction.mockImplementation(
      (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma),
    );
    (resolveAttendanceScope as jest.Mock).mockResolvedValue({
      tenantId: TENANT,
      organizationId: ORG,
    });
    prisma.transition_records.findFirst.mockResolvedValue(null);
    prisma.transition_records.create.mockResolvedValue({ id: 'record-1' });
    prisma.$executeRaw.mockResolvedValue(1);
  });

  afterEach(() => jest.restoreAllMocks());

  it('admits with the authoritative row state and version, then publishes and records in one transaction', async () => {
    prisma.attendance_policy_versions.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(publishedRow());
    const admit = jest.spyOn(transitions, 'admit');

    const view = await service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
      intent_id: PUBLISH_INTENT,
      base_version: 3,
    });

    expect(admit).toHaveBeenCalledWith({
      transition_id: PUBLISH,
      current_state: 'draft',
      current_version: 3,
      base_version: 3,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    // The publish call, then the audit chain lock (feature 15 FR-003).
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    expect(prisma.transition_records.create).toHaveBeenCalledTimes(1);
    expect(prisma.transition_records.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        aggregate_type: 'attendance_policy_version',
        aggregate_id: VERSION,
        transition_id: PUBLISH,
        contract_version: PUBLISHED_WORKFLOW_CONTRACT.contract_version,
        base_version: BigInt(3),
        result_version: BigInt(4),
        intent_id: PUBLISH_INTENT,
        actor_principal_id: ACTOR,
      }),
    );
    expect(view.status).toBe('published');
  });

  it('throws WORKFLOW.TRANSITION.UNKNOWN when the contract entry is removed, and writes nothing', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow(),
    );
    // Mutation drill: the same decision against a contract without the entry.
    const withoutEntry = { ...PUBLISHED_WORKFLOW_CONTRACT, transitions: [] };
    jest.spyOn(transitions, 'admit').mockImplementation((request) => {
      const decision = decideWorkflowTransition(
        withoutEntry,
        WORKFLOW_PUBLISHED_CONTRACT_VERSIONS,
        request,
      );
      if (decision.ok) return decision.entry;
      throw new DomainException(decision.code, 'unavailable');
    });

    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: PUBLISH_INTENT,
        base_version: 3,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.WORKFLOW_TRANSITION_UNKNOWN });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.transition_records.create).not.toHaveBeenCalled();
  });

  it.each([
    ['a stale base_version', 2],
    ['an absent base_version', undefined],
  ])('logs %s under report_only and still publishes', async (_label, base) => {
    prisma.attendance_policy_versions.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(publishedRow());

    const view = await service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
      intent_id: PUBLISH_INTENT,
      base_version: base,
    });

    expect(view.status).toBe('published');
    // The publish call, then the audit chain lock (feature 15 FR-003).
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    expect(prisma.transition_records.create).toHaveBeenCalledTimes(1);
    const reportOnly = warnings.filter((w) =>
      w.startsWith('workflow.transition.report_only'),
    );
    expect(reportOnly).toHaveLength(1);
    expect(reportOnly[0]).toContain(ErrorCode.WORKFLOW_VERSION_STALE);
    // Ids only: no tenant, school, principal or intent in any log line.
    for (const id of [TENANT, ORG, ACTOR, PUBLISH_INTENT, VERSION]) {
      expect(warnings.join('\n')).not.toContain(id);
    }
  });

  it('keeps intent replay: the version this intent published is returned with no second write', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      publishedRow(),
    );

    const view = await service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
      intent_id: PUBLISH_INTENT,
    });

    expect(view.id).toBe(VERSION);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.transition_records.create).not.toHaveBeenCalled();
  });

  it('rolls the record back with the publish when the database function refuses', async () => {
    prisma.attendance_policy_versions.findFirst
      .mockResolvedValueOnce(policyRow({ configuration: null }))
      .mockResolvedValueOnce(policyRow({ configuration: null }));
    prisma.$executeRaw.mockRejectedValueOnce(
      new Error('attendance.policy_not_configured'),
    );

    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: PUBLISH_INTENT,
        base_version: 3,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
    });
    expect(prisma.transition_records.create).not.toHaveBeenCalled();
  });

  it.each([
    ['a row in another tenant', { tenantId: TENANT, organizationId: ORG }],
    [
      'a row in another school of the same tenant',
      {
        tenantId: TENANT,
        organizationId: '23232323-2323-4232-8232-232323232323',
      },
    ],
  ])('answers not found for %s and writes nothing', async (_label, scope) => {
    (resolveAttendanceScope as jest.Mock).mockResolvedValue(scope);
    // The scoped lookup finds nothing: the row lives outside these predicates.
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(null);
    const admit = jest.spyOn(transitions, 'admit');

    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: PUBLISH_INTENT,
        base_version: 3,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_POLICY_NOT_FOUND });
    expect(prisma.attendance_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: VERSION,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
        },
      }),
    );
    expect(admit).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.transition_records.create).not.toHaveBeenCalled();
  });

  it('validates base_version as an optional integer >= 1 and never reads a transition id from the body', async () => {
    const bad = plainToInstance(PublishPolicyDto, {
      intent_id: PUBLISH_INTENT,
      base_version: 0,
    });
    expect((await validate(bad)).map((e) => e.property)).toContain(
      'base_version',
    );
    const ok = plainToInstance(PublishPolicyDto, { intent_id: PUBLISH_INTENT });
    expect(await validate(ok)).toHaveLength(0);
    expect(Object.keys(new PublishPolicyDto())).not.toContain('transition_id');
  });
});
