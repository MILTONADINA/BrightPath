/**
 * Wave b wiring (feature 33 FR-019, FR-027, FR-029, FR-030; feature 30
 * FR-025..FR-028): the school-named approver adapter behind the security
 * ports, reached through the real module classes. No approver token is
 * overridden; only Prisma is an in-memory double.
 */
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Type } from '@nestjs/common';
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

  it('keeps a retention policy refused: no grant family names its approver', async () => {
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
