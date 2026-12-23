import { ContextIdFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  POLICY_APPROVE,
  POLICY_NAME_APPROVER,
  type ProgressionPolicyApproval,
} from './progression-policy-contract';
import { approveProgressionPolicy } from './progression-policy-publication.helper';
import { ProgressionPolicyVersionsService } from './progression-policy-versions.service';
import { buildProgressionPolicyWorld } from './testing/progression-policy-world';

/**
 * INV-TENANCY-001 for the policy lifecycle (J165): each query carries both the
 * tenant and the school predicate. Every case runs once against a sibling school
 * of the caller's tenant and once against another tenant that holds the same
 * school id, so that dropping either predicate alone fails a test.
 */
const record = {
  reason_ref: 'school/decision-reason-1',
  evidence_ref: 'school/recorded-evidence-1',
  provenance_ref: 'school/evidence-source-1',
};
const OUTSIDE = [
  'a sibling school',
  'another tenant with the same school id',
] as const;
type Outside = (typeof OUTSIDE)[number];

const notFound = { code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND };
const notGranted = { code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED };

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

async function fixture(outside: Outside) {
  const policy = buildProgressionPolicyWorld();
  const { world } = policy;
  const { ids, prisma } = world;
  prisma.tables.progression_policy_versions = [];
  const home = { tenant_id: ids.tenant, organization_id: ids.school };
  const other =
    outside === 'a sibling school'
      ? { tenant_id: ids.tenant, organization_id: ids.sibling }
      : { tenant_id: policy.otherTenant, organization_id: ids.school };
  const drafter = policy.person();
  const approver = policy.person();
  const unnamed = policy.person();
  policy.name(drafter);
  policy.name(approver);
  const actorOf = (id: string) => ({
    tenantId: ids.tenant,
    organizationId: ids.school,
    actorId: id,
  });

  const moduleRef = await Test.createTestingModule({
    providers: [
      ProgressionPolicyVersionsService,
      NamedApproverService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const contextId = ContextIdFactory.create();
  moduleRef.registerRequestByContextId(
    { user: { tenant_id: ids.tenant } },
    contextId,
  );
  const service = await moduleRef.resolve(
    ProgressionPolicyVersionsService,
    contextId,
  );

  const version = (
    scope: typeof home,
    patch: Record<string, unknown> = {},
  ): Record<string, unknown> & { id: string } => {
    const row = prisma.seed('progression_policy_versions', {
      ...scope,
      version: 1,
      status: 'draft',
      programme_type: 'school_level',
      effective_from: new Date('2026-01-01'),
      effective_to: null,
      rule_ref: 'school/rule',
      required_evidence: [],
      notice_ref: 'school/notice',
      appeal_ref: 'school/appeal',
      drafted_by: null,
      ...patch,
    });
    return Object.assign(row, { id: String(row.id) });
  };
  const draftInput = (intentId: string = randomUUID()) => ({
    ...record,
    intent_id: intentId,
    effective_from: '2027-01-01',
    effective_to: null,
    rule_ref: 'school/progression/rules-v1',
    required_evidence: ['final_results'],
    notice_ref: 'school/notice-v1',
    appeal_ref: 'school/appeal-v1',
  });
  const approval = (
    draftId: string,
    baseVersionId: string | null = null,
  ): ProgressionPolicyApproval => ({
    ...record,
    intent_id: randomUUID(),
    draft_id: draftId,
    base_version_id: baseVersionId,
  });
  const ownVersions = () =>
    prisma
      .rows('progression_policy_versions')
      .filter(
        (row) =>
          row.tenant_id === home.tenant_id &&
          row.organization_id === home.organization_id,
      );

  /** A complete school-issued drafting grant chain, each part placeable. */
  const grantChain = (
    principalId: string,
    scopes: {
      grant?: typeof home;
      issuer?: typeof home;
      event?: typeof home;
    },
  ) => {
    const grantScope = scopes.grant ?? home;
    const at = (scope: typeof home, id: string) => ({
      id,
      tenantId: scope.tenant_id,
      schoolId: scope.organization_id,
    });
    const namer = randomUUID();
    const issuerScope = scopes.issuer ?? grantScope;
    const parent = policy.grantRow(
      at(issuerScope, namer),
      issuerScope.organization_id,
      { operations: [POLICY_NAME_APPROVER] },
    );
    const intentId = randomUUID();
    const grant = policy.grantRow(
      at(grantScope, principalId),
      grantScope.organization_id,
      {
        operations: [POLICY_APPROVE],
        parent_grant_id: parent.id,
        granted_by: namer,
        intent_id: intentId,
      },
    );
    prisma.seed('access_grant_events', {
      ...(scopes.event ?? grantScope),
      grant_id: grant.id,
      actor_id: namer,
      kind: 'ISSUED',
      intent_id: intentId,
    });
    return grant;
  };

  return {
    policy,
    world,
    home,
    other,
    service,
    drafter: actorOf(drafter.id),
    approver: actorOf(approver.id),
    unnamed: actorOf(unnamed.id),
    version,
    draftInput,
    approval,
    ownVersions,
    grantChain,
  };
}

describe.each(OUTSIDE)('policy lifecycle predicates against %s', (outside) => {
  it('lists and reads only the own school', async () => {
    const f = await fixture(outside);
    const theirs = f.version(f.other, { version: 7 });
    const mine = f.version(f.home);
    await expect(f.service.list(f.drafter)).resolves.toMatchObject({
      data: [{ id: mine.id }],
      complete: true,
    });
    await expect(f.service.read(f.drafter, theirs.id)).rejects.toMatchObject(
      notFound,
    );
  });

  it('does not answer a draft from their intent of the same id', async () => {
    const f = await fixture(outside);
    const intentId = randomUUID();
    f.world.prisma.seed('progression_policy_intents', {
      ...f.other,
      actor_id: randomUUID(),
      intent_id: intentId,
      operation: 'draft',
      request_digest: 'theirs',
      version_id: f.version(f.other, { version: 9 }).id,
      answered_effective_to: null,
    });
    await f.service.draft(f.drafter, f.draftInput(intentId));
    expect(f.ownVersions()).toHaveLength(1);
  });

  it('never rebuilds a replayed answer from their version', async () => {
    const f = await fixture(outside);
    const body = f.draftInput();
    await f.service.draft(f.drafter, body);
    const theirs = f.version(f.other, { version: 9 });
    f.world.prisma.rows('progression_policy_intents')[0].version_id = theirs.id;
    await expect(f.service.draft(f.drafter, body)).rejects.toThrow(
      'Progression policy intent names no version of this school.',
    );
  });

  it('numbers a draft from the own school versions only', async () => {
    const f = await fixture(outside);
    f.version(f.other, { version: 40 });
    await f.service.draft(f.drafter, f.draftInput());
    expect(f.ownVersions()).toEqual([expect.objectContaining({ version: 1 })]);
  });

  it('answers not found for their draft before judging its author', async () => {
    const f = await fixture(outside);
    const theirs = f.version(f.other);
    await expect(
      f.service.approve(f.approver, f.approval(theirs.id)),
    ).rejects.toMatchObject(notFound);
    expect(theirs.status).toBe('draft');
  });

  it('publishes a first version although they hold an approved one', async () => {
    const f = await fixture(outside);
    const theirs = f.version(f.other, { status: 'approved' });
    const mine = f.version(f.home, {
      drafted_by: f.drafter.actorId,
      effective_from: new Date('2027-01-01'),
    });
    await f.service.approve(f.approver, f.approval(mine.id));
    expect(mine.status).toBe('approved');
    expect(theirs).toMatchObject({ status: 'approved', effective_to: null });
  });

  it('never supersedes their approved version as a base', async () => {
    const f = await fixture(outside);
    const theirs = f.version(f.other, { status: 'approved' });
    const mine = f.version(f.home, {
      version: 2,
      drafted_by: f.drafter.actorId,
      effective_from: new Date('2027-01-01'),
    });
    await expect(
      f.service.approve(f.approver, f.approval(mine.id, theirs.id)),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT });
    expect(theirs).toMatchObject({ status: 'approved', effective_to: null });
    expect(mine.status).toBe('draft');
  });

  it('the publisher itself cannot find their draft', async () => {
    const f = await fixture(outside);
    const theirs = f.version(f.other);
    const db = f.world.prisma;
    await expect(
      db.$transaction((tx) =>
        approveProgressionPolicy(tx, f.approver, f.approval(theirs.id)),
      ),
    ).rejects.toMatchObject(notFound);
    expect(theirs.status).toBe('draft');
  });

  it.each(['grant', 'issuer', 'event'] as const)(
    'refuses a drafting grant whose %s row is theirs',
    async (part) => {
      const f = await fixture(outside);
      f.grantChain(f.unnamed.actorId, {
        grant: f.home,
        issuer: f.home,
        event: f.home,
        [part]: f.other,
      });
      await expect(
        f.service.draft(f.unnamed, f.draftInput()),
      ).rejects.toMatchObject(notGranted);
      expect(f.ownVersions()).toHaveLength(0);
    },
  );

  it('is not revoked by their revocation row', async () => {
    const f = await fixture(outside);
    const grant = f.grantChain(f.unnamed.actorId, {});
    f.world.prisma.seed('access_grant_revocations', {
      ...f.other,
      grant_id: grant.id,
    });
    await f.service.draft(f.unnamed, f.draftInput());
    expect(f.ownVersions()).toHaveLength(1);
  });

  it('names an approver past their grant of the same intent id', async () => {
    const f = await fixture(outside);
    const namer = f.policy.person();
    f.policy.grantRow(namer, f.world.ids.school, {
      operations: [POLICY_NAME_APPROVER],
    });
    const intentId = randomUUID();
    f.policy.grantRow(
      {
        id: randomUUID(),
        tenantId: f.other.tenant_id,
        schoolId: f.other.organization_id,
      },
      f.other.organization_id,
      { intent_id: intentId, request_digest: 'theirs' },
    );
    await expect(
      f.service.nameApprover(
        { ...f.unnamed, actorId: namer.id },
        {
          ...record,
          principal_id: f.unnamed.actorId,
          intent_id: intentId,
          effective_from: new Date('2020-01-01'),
          effective_to: new Date('2040-01-01'),
        },
      ),
    ).resolves.toEqual(expect.any(String));
  });

  it('does not name a person whose profile is theirs', async () => {
    const f = await fixture(outside);
    const namer = f.policy.person();
    f.policy.grantRow(namer, f.world.ids.school, {
      operations: [POLICY_NAME_APPROVER],
    });
    const principal = randomUUID();
    f.world.prisma.seed('profiles', { id: principal, ...f.other });
    await expect(
      f.service.nameApprover(
        { ...f.unnamed, actorId: namer.id },
        {
          ...record,
          principal_id: principal,
          intent_id: randomUUID(),
          effective_from: new Date('2020-01-01'),
          effective_to: new Date('2040-01-01'),
        },
      ),
    ).rejects.toMatchObject(notGranted);
  });
});
