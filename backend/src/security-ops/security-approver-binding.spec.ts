/**
 * Wave b wiring (feature 33 FR-019, FR-027, FR-029, FR-030; feature 30
 * FR-025..FR-028): the school-named approver adapter behind the security
 * ports, reached through the real module classes. No approver token is
 * overridden; only Prisma is an in-memory double.
 */
import { ContextIdFactory } from '@nestjs/core';
import { ELEVATION_ROW, isElevationRead } from './security-step-up.spec-helper';
import { Test } from '@nestjs/testing';
import type { Type } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import {
  REFUSE_REPORT_CARD_DELIVERY_APPROVERS,
  authorizeDeliveryDecision,
} from '../record-boundaries/report-cards/report-card-delivery-governance.helper';
import { artifactDigest } from '../audit/api-provider-observability.helper';
import { AuditModule } from '../audit/audit.module';
import {
  OPERATION_EVIDENCE_PIPELINE,
  type OperationEvidencePipeline,
} from '../audit/operation-evidence-collectors.helper';
import { OperationEvidencePublicationReader } from '../audit/operation-evidence-publication-reader.service';
import type { OperationEvidencePublication } from '../audit/operation-evidence-publication.helper';
import { OperationEvidencePublicationService } from '../audit/operation-evidence-publication.service';
import { approverOperation } from '../approver-grants/approver-families';
import {
  ADMIN,
  END,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { GovernedFakeDb } from '../common/security-content/governed-fake-db.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  ACTOR as LIFECYCLE_ACTOR,
  LifecycleDb,
  decision as safetyDecision,
  lifecycleFixture,
} from './security-governed-lifecycle.spec-helper';
import { SecurityEntryProceduresService } from './security-entry-procedures.service';
import { SecurityGovernanceModule } from './security-governance.module';
import { SecurityOpsFakeDb } from './security-ops-fake-db.spec-helper';
import { SecurityOpsModule } from './security-ops.module';
import { SecurityRetentionPoliciesService } from './security-retention-policies.service';
import { SecurityRoundAssignmentLifecycleService } from './security-round-assignment-lifecycle.service';

const DRAFT = '40000000-0000-4000-8000-000000000001';
const ROUND = '80000000-0000-4000-8000-000000000001';
const ASSIGNMENT = '50000000-0000-4000-8000-000000000001';
const intent = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const GRANT_DELEGATES = new Set([
  'access_grants',
  'access_grant_revocations',
  'profiles',
  'organizations',
  'user_roles',
  '$queryRaw',
  '$executeRaw',
]);

type Work = (tx: object) => Promise<unknown>;
type Domain = { $transaction: (work: Work) => Promise<unknown> };

/** The domain double plus the approver-grant tables, one client and one tx. */
function joined(
  domain: Domain,
  grants: ReturnType<typeof world>['db'],
  beforeTransaction: () => void = () => undefined,
): object {
  const wrap = (target: object): object =>
    new Proxy(target, {
      get: (inner, property: string) => {
        if (property === '$transaction')
          return (work: Work) => {
            beforeTransaction();
            return domain.$transaction((tx) => work(wrap(tx)));
          };
        if (property === '$queryRaw')
          return (query: unknown, ...rest: unknown[]) =>
            isElevationRead(query)
              ? Promise.resolve([ELEVATION_ROW()])
              : (Reflect.get(grants, property) as (...a: unknown[]) => unknown)(
                  query,
                  ...rest,
                );
        return GRANT_DELEGATES.has(property)
          ? Reflect.get(grants, property)
          : Reflect.get(inner, property);
      },
    });
  return wrap(domain);
}

async function resolve<T>(
  module: Type<unknown>,
  service: Type<T>,
  client: object,
  user: object,
): Promise<T> {
  const testing = await Test.createTestingModule({ imports: [module] })
    .overrideProvider(PrismaService)
    .useValue(client)
    .compile();
  const contextId = ContextIdFactory.create();
  testing.registerRequestByContextId({ user }, contextId);
  return testing.resolve(service, contextId, { strict: false });
}

const nomination = (
  grants: ReturnType<typeof world>,
  family: string,
  principal = PERSON,
) =>
  grants.seed({
    role: null,
    principal_id: principal,
    granted_by: ADMIN,
    operations: [approverOperation(family)],
    effective_to: END,
  });

const actor = (userId: string, schoolId = SCHOOL, tenantId = TENANT) => ({
  userId,
  schoolId,
  tenantId,
  sessionId: 'session-1',
});

describe('AC3 entry procedure publication is bound to the named approver grant', () => {
  async function setup(user: object = { tenant_id: TENANT }) {
    const grants = world();
    const domain = new GovernedFakeDb();
    domain.seed('security_entry_procedure_drafts', {
      id: DRAFT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      base_version: 0,
      required_fields: ['phone'],
      retention_class: 'visitor-standard',
      day_boundary_minutes: 0,
      drafted_by: OTHER,
    });
    let revokeAtWrite: string | undefined;
    const service = await resolve(
      SecurityGovernanceModule,
      SecurityEntryProceduresService,
      joined(domain.client, grants.db, () => {
        if (revokeAtWrite)
          grants.db.access_grant_revocations.rows.push({
            tenant_id: TENANT,
            organization_id: SCHOOL,
            grant_id: revokeAtWrite,
          });
      }),
      user,
    );
    const publish = (userId: string, n = 1) =>
      service.publish(actor(userId), DRAFT, {
        intent_id: intent(n),
        reason: 'reviewed',
      });
    return {
      grants,
      domain,
      publish,
      revokeAtWrite: (id: string) => (revokeAtWrite = id),
    };
  }
  const refused = { response: { code: 'SECURITY.VERSION.APPROVER_REQUIRED' } };

  it('admits the person the school named and no one else', async () => {
    const f = await setup();
    nomination(f.grants, 'security.entry_procedures');
    await expect(f.publish(ADMIN)).rejects.toMatchObject(refused);
    expect(f.domain.rows('security_entry_procedures')).toHaveLength(0);
    await expect(f.publish(PERSON, 2)).resolves.toMatchObject({
      published_by: PERSON,
      drafted_by: OTHER,
    });
    expect(f.domain.rows('security_entry_procedures')).toHaveLength(1);
  });

  it('refuses the drafter even when the school named them', async () => {
    const f = await setup();
    nomination(f.grants, 'security.entry_procedures', OTHER);
    await expect(f.publish(OTHER)).rejects.toMatchObject({
      response: { code: 'SECURITY.VERSION.SELF_APPROVAL' },
    });
    expect(f.domain.rows('security_entry_procedures')).toHaveLength(0);
  });

  it('refuses a nomination for another family', async () => {
    const f = await setup();
    nomination(f.grants, 'security.round_assignments');
    await expect(f.publish(PERSON)).rejects.toMatchObject(refused);
  });

  it.each([
    { tenant_id: FOREIGN },
    { tenant_id: TENANT, actorSub: ADMIN },
    { tenant_id: TENANT, impersonationSessionId: ADMIN },
    {},
  ])('refuses a request that is %j', async (user) => {
    const f = await setup(user);
    nomination(f.grants, 'security.entry_procedures');
    await expect(f.publish(PERSON)).rejects.toMatchObject(refused);
    expect(f.domain.rows('security_entry_procedures')).toHaveLength(0);
  });

  it('writes nothing when the nomination is revoked between the check and the write', async () => {
    const f = await setup();
    const grant = nomination(f.grants, 'security.entry_procedures');
    f.revokeAtWrite(String(grant.id));
    await expect(f.publish(PERSON)).rejects.toMatchObject(refused);
    expect(f.domain.rows('security_entry_procedures')).toHaveLength(0);
    expect(f.domain.rows('security_entry_procedure_publications')).toHaveLength(
      0,
    );
  });

  it('keeps a retention policy refused without its own nomination', async () => {
    const grants = world();
    const domain = new GovernedFakeDb();
    nomination(grants, 'security.entry_procedures');
    const service = await resolve(
      SecurityGovernanceModule,
      SecurityRetentionPoliciesService,
      joined(domain.client, grants.db),
      { tenant_id: TENANT },
    );
    await expect(
      service.publish(actor(PERSON), DRAFT, {
        intent_id: intent(9),
        reason: 'reviewed',
      }),
    ).rejects.toMatchObject(refused);
    expect(domain.calls).toEqual([]);
  });
});

/** The school grant lock: only a check on the writing transaction takes it. */
const lockedSchool = (grants: ReturnType<typeof world>) =>
  grants.db.$executeRaw.mock.calls.some(([query]) => {
    // A tagged-template call passes its strings here, which carry no values.
    const values: unknown = query?.values;
    return (
      Array.isArray(values) &&
      values.includes(`access-role-grants:${TENANT}:${SCHOOL}`)
    );
  });

describe('AC2 retention policy publication is bound to the named approver grant', () => {
  async function setup() {
    const grants = world();
    const domain = new GovernedFakeDb();
    domain.seed('security_retention_policy_drafts', {
      id: DRAFT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      base_version: 0,
      record_kind: 'visitor_entry',
      retention_class: 'class-a',
      period_days: 7,
      drafted_by: OTHER,
    });
    let writes = 0;
    let revokeAtWrite: string | undefined;
    const service = await resolve(
      SecurityGovernanceModule,
      SecurityRetentionPoliciesService,
      joined(domain.client, grants.db, () => {
        writes += 1;
        if (revokeAtWrite)
          grants.db.access_grant_revocations.rows.push({
            tenant_id: TENANT,
            organization_id: SCHOOL,
            grant_id: revokeAtWrite,
          });
      }),
      { tenant_id: TENANT },
    );
    const publish = (userId: string, n = 1) =>
      service.publish(actor(userId), DRAFT, {
        intent_id: intent(n),
        reason: 'reviewed',
      });
    return {
      grants,
      domain,
      publish,
      writes: () => writes,
      revokeAtWrite: (id: string) => (revokeAtWrite = id),
    };
  }
  const refused = { response: { code: 'SECURITY.VERSION.APPROVER_REQUIRED' } };

  it('a named person publishes; a person nobody named is refused', async () => {
    const f = await setup();
    nomination(f.grants, 'security.retention_policy');
    await expect(f.publish(ADMIN)).rejects.toMatchObject(refused);
    expect(f.domain.rows('security_retention_policies')).toHaveLength(0);
    await expect(f.publish(PERSON, 2)).resolves.toMatchObject({
      published_by: PERSON,
      drafted_by: OTHER,
    });
    expect(f.domain.rows('security_retention_policies')).toHaveLength(1);
    expect(lockedSchool(f.grants)).toBe(true);
  });

  it('refuses the drafter even when the school named them', async () => {
    const f = await setup();
    nomination(f.grants, 'security.retention_policy', OTHER);
    await expect(f.publish(OTHER)).rejects.toMatchObject({
      response: { code: 'SECURITY.VERSION.SELF_APPROVAL' },
    });
    expect(f.domain.rows('security_retention_policies')).toHaveLength(0);
  });

  it('writes nothing when the nomination is withdrawn before the write', async () => {
    const f = await setup();
    const grant = nomination(f.grants, 'security.retention_policy');
    f.revokeAtWrite(String(grant.id));
    await expect(f.publish(PERSON)).rejects.toMatchObject(refused);
    // The first check passed, so the refusal came from the writing transaction.
    expect(f.writes()).toBe(1);
    expect(f.domain.rows('security_retention_policies')).toHaveLength(0);
    expect(
      f.domain.rows('security_retention_policy_publications'),
    ).toHaveLength(0);
  });
});

describe('AC2 operation evidence collection is bound to the named approver grant', () => {
  const artifact = {
    treeHash: 'a'.repeat(40),
    catalogueDigest: 'b'.repeat(64),
    environment: 'test',
  };
  // No pipeline validator exists in the product; the test stands in for it.
  const pipeline: OperationEvidencePipeline = {
    currentBinding: () => artifact,
    validateEvidence: () => Promise.resolve('passed'),
  };
  const command: OperationEvidencePublication = {
    id: intent(20),
    operationId: 'school.operation-1',
    linkKind: 'requirement',
    evidenceKind: null,
    declaredEvidenceKinds: [],
    reference: 'requirement-1',
    artifactDigest: artifactDigest(artifact)!,
    producerId: OTHER,
    supersedesId: null,
    reasonReference: 'collection-1',
    provenanceReference: 'pipeline-run-1',
    effectiveFrom: '2026-12-22T08:00:00Z',
    effectiveTo: '2027-01-01T00:00:00Z',
  };
  const now = new Date('2026-12-22T09:00:00Z');

  async function setup(bound: OperationEvidencePipeline | null = pipeline) {
    const grants = world();
    for (const profile of grants.db.profiles.rows)
      profile.organization_id = SCHOOL;
    const domain = new LifecycleDb();
    let revokeAtWrite: string | undefined;
    const client = joined(domain, grants.db, () => {
      if (revokeAtWrite)
        grants.db.access_grant_revocations.rows.push({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          grant_id: revokeAtWrite,
        });
    });
    const builder = Test.createTestingModule({
      imports: [AuditModule],
    })
      .overrideProvider(PrismaService)
      .useValue(client);
    if (bound)
      builder.overrideProvider(OPERATION_EVIDENCE_PIPELINE).useValue(bound);
    const testing = await builder.compile();
    const contextId = ContextIdFactory.create();
    testing.registerRequestByContextId(
      { user: { tenant_id: TENANT } },
      contextId,
    );
    const writer = await testing.resolve(
      OperationEvidencePublicationService,
      contextId,
      { strict: false },
    );
    const reader = await testing.resolve(
      OperationEvidencePublicationReader,
      contextId,
      { strict: false },
    );
    return {
      grants,
      domain,
      record: (userId: string, schoolId = SCHOOL) =>
        writer.record(actor(userId, schoolId), command, now),
      list: (userId: string) => reader.list(actor(userId), {}),
      revokeAtWrite: (id: string) => (revokeAtWrite = id),
    };
  }
  const code = (value: string) => ({ response: { code: value } });
  const required = code('OPERATION_EVIDENCE_COLLECTOR_REQUIRED');
  const notNamed = code('OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED');

  it('a named collector publishes and lists; a person nobody named does neither', async () => {
    const f = await setup();
    nomination(f.grants, 'operation_evidence_collection');
    await expect(f.record(ADMIN)).rejects.toMatchObject(required);
    await expect(f.list(ADMIN)).rejects.toMatchObject(required);
    expect(f.domain.rows('operation_evidence_publications')).toHaveLength(0);
    await expect(f.record(PERSON)).resolves.toMatchObject({
      publication: {
        collector_id: PERSON,
        producer_id: OTHER,
        result: 'passed',
      },
    });
    await expect(f.list(PERSON)).resolves.toMatchObject({
      data: [{ id: command.id }],
    });
    expect(lockedSchool(f.grants)).toBe(true);
  });

  it('refuses the producer even when the school named them', async () => {
    const f = await setup();
    nomination(f.grants, 'operation_evidence_collection', OTHER);
    await expect(f.record(OTHER)).rejects.toMatchObject(required);
    expect(f.domain.rows('operation_evidence_publications')).toHaveLength(0);
  });

  it('writes nothing when the nomination is withdrawn before the write', async () => {
    const f = await setup();
    const grant = nomination(f.grants, 'operation_evidence_collection');
    f.revokeAtWrite(String(grant.id));
    await expect(f.record(PERSON)).rejects.toMatchObject(notNamed);
    expect(f.domain.rows('operation_evidence_publications')).toHaveLength(0);
    expect(f.domain.rows('operation_evidence_links')).toHaveLength(0);
  });

  it('says the school has named nobody, for another school and for another family', async () => {
    const f = await setup();
    nomination(f.grants, 'security.retention_policy');
    await expect(f.record(PERSON)).rejects.toMatchObject(notNamed);
    await expect(f.list(PERSON)).rejects.toMatchObject(notNamed);
    nomination(f.grants, 'operation_evidence_collection');
    await expect(f.record(PERSON, SIBLING)).rejects.toMatchObject(notNamed);
    expect(f.domain.rows('operation_evidence_publications')).toHaveLength(0);
  });

  it('with no pipeline bound nothing is published, while a named collector lists', async () => {
    const f = await setup(null);
    nomination(f.grants, 'operation_evidence_collection');
    await expect(f.record(PERSON)).rejects.toMatchObject(
      code('OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE'),
    );
    expect(f.domain.rows('operation_evidence_publications')).toHaveLength(0);
    await expect(f.list(PERSON)).resolves.toMatchObject({ data: [] });
  });
});

/** What a screen receives, through the production error filter. */
function onTheWire(refusal: unknown) {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const json = jest.fn();
  const response = { status: jest.fn(() => ({ json })), setHeader: jest.fn() };
  const request = { path: '/x', url: '/x', method: 'POST', headers: {} };
  try {
    new HttpExceptionFilter().catch(
      refusal,
      new ExecutionContextHost([request, response]),
    );
  } finally {
    process.env.NODE_ENV = previous;
  }
  return { status: response.status, json };
}

describe('AC3 every not-named refusal tells the screen to invite and name an approver', () => {
  const INVITE = /[Ii]nvite (a person )?and name (them as )?an approver/;
  const roundCommand = {
    id: ASSIGNMENT,
    roundId: ROUND,
    officerId: OTHER,
    windowStart: '2026-12-22T08:00:00Z',
    windowEnd: '2026-12-22T12:00:00Z',
    requiredCheckpoints: ['Gate A'],
    completionRule: {
      requireLocationFix: true,
      requireCaptureInWindow: true,
      allowLate: false,
    },
    reasonReference: 'plan-1',
    evidenceReference: 'evidence-1',
  };
  const schoolOf = (grants: ReturnType<typeof world>) => {
    for (const profile of grants.db.profiles.rows)
      profile.organization_id = SCHOOL;
    return grants;
  };
  const caught = (work: Promise<unknown>) =>
    work.then(
      () => {
        throw new Error('expected a refusal');
      },
      (error: unknown) => error,
    );

  const cases: Array<[string, () => Promise<unknown>]> = [
    [
      'SECURITY_ROUND_APPROVER_NOT_NAMED',
      async () => {
        const grants = schoolOf(world());
        const service = await resolve(
          SecurityOpsModule,
          SecurityRoundAssignmentLifecycleService,
          joined(new SecurityOpsFakeDb(), grants.db),
          { tenant_id: TENANT },
        );
        return caught(service.issue(actor(PERSON), roundCommand));
      },
    ],
    [
      'OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED',
      async () => {
        const grants = schoolOf(world());
        const reader = await resolve(
          AuditModule,
          OperationEvidencePublicationReader,
          joined(new LifecycleDb(), grants.db),
          { tenant_id: TENANT },
        );
        return caught(reader.list(actor(PERSON), {}));
      },
    ],
    [
      'SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED',
      () => {
        const f = lifecycleFixture();
        // No appointment authority is bound in the product; this stands in.
        f.authority.hasNamedApprover = () => Promise.resolve(false);
        return caught(
          f.safety.record(
            LIFECYCLE_ACTOR,
            safetyDecision,
            new Date('2026-12-22T09:00:00Z'),
          ),
        );
      },
    ],
    [
      'SECURITY.VERSION.APPROVER_REQUIRED',
      async () => {
        const service = await resolve(
          SecurityGovernanceModule,
          SecurityEntryProceduresService,
          joined(new GovernedFakeDb().client, world().db),
          { tenant_id: TENANT },
        );
        return caught(
          service.publish(actor(PERSON), DRAFT, {
            intent_id: intent(30),
            reason: 'reviewed',
          }),
        );
      },
    ],
    [
      'REPORT_CARD.DELIVERY.APPROVER_REQUIRED',
      () =>
        caught(
          authorizeDeliveryDecision(
            {
              tenantId: TENANT,
              organizationId: SCHOOL,
              personId: PERSON,
              scope: { tenantWide: false, organizationIds: [SCHOOL] },
            },
            {
              reason: 'reviewed',
              evidence: 'minute 4',
              provenance: 'desk',
              subjectId: OTHER,
            },
            REFUSE_REPORT_CARD_DELIVERY_APPROVERS,
          ),
        ),
    ],
  ];

  it.each(cases)(
    '%s reaches the wire with the prompt',
    async (code, refuse) => {
      const wire = onTheWire(await refuse());
      expect(wire.status).toHaveBeenCalledWith(403);
      expect(wire.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code,
            message: expect.stringMatching(INVITE),
          }),
        }),
      );
    },
  );
});

describe('AC3 round assignment is bound to the named approver grant', () => {
  const command = (officerId: string) => ({
    id: ASSIGNMENT,
    roundId: ROUND,
    officerId,
    windowStart: '2026-12-22T08:00:00Z',
    windowEnd: '2026-12-22T12:00:00Z',
    requiredCheckpoints: ['Gate A'],
    completionRule: {
      requireLocationFix: true,
      requireCaptureInWindow: true,
      allowLate: false,
    },
    reasonReference: 'plan-1',
    evidenceReference: 'evidence-1',
  });

  async function setup() {
    const grants = world();
    for (const profile of grants.db.profiles.rows)
      profile.organization_id = SCHOOL;
    const domain = new SecurityOpsFakeDb();
    domain.seed('security_rounds', {
      id: ROUND,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    const service = await resolve(
      SecurityOpsModule,
      SecurityRoundAssignmentLifecycleService,
      joined(domain, grants.db),
      { tenant_id: TENANT },
    );
    return { grants, domain, service };
  }
  const code = (value: string) => ({ response: { code: value } });

  it('admits the named approver, never for themselves and never anyone else', async () => {
    const f = await setup();
    nomination(f.grants, 'security.round_assignments');
    await expect(
      f.service.issue(actor(ADMIN), command(OTHER)),
    ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_REQUIRED'));
    await expect(
      f.service.issue(actor(PERSON), command(PERSON)),
    ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_REQUIRED'));
    await expect(
      f.service.issue(actor(PERSON, SIBLING), command(OTHER)),
    ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_NOT_NAMED'));
    expect(f.domain.rows('security_round_assignments')).toEqual([]);
    await expect(
      f.service.issue(actor(PERSON), command(OTHER)),
    ).resolves.toMatchObject({ replayed: false });
  });

  it('says so when the school has named nobody for round assignments', async () => {
    const f = await setup();
    await expect(
      f.service.issue(actor(PERSON), command(OTHER)),
    ).rejects.toMatchObject({
      response: {
        code: 'SECURITY_ROUND_APPROVER_NOT_NAMED',
        prompt: 'name_approver',
        family: 'security.round_assignments',
      },
    });
    expect(f.domain.rows('security_round_assignments')).toEqual([]);
  });
});
