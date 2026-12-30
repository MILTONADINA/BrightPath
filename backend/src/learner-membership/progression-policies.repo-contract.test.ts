import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { approverOperation } from '../approver-grants/approver-families';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { ProgressionPolicyVersionsService } from './progression-policy-versions.service';

/**
 * J165 on a real PostgreSQL holding the whole migration chain, through the real
 * PrismaService: the named-approver reads, the database clock, the school lock,
 * the drafter column and its guard. One connection; concurrency is not proven.
 */
jest.setTimeout(300_000);
const saved = { ...process.env };
let db: ReleaseAuthorityDb;

const tenantId = randomUUID();
const organizationId = randomUUID();
const drafter = randomUUID();
const approver = randomUUID();
const unnamed = randomUUID();
const namer = randomUUID();
const founder = randomUUID();
const digest = 'a'.repeat(64);

beforeAll(async () => {
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  await seed();
});

afterAll(async () => {
  await db.stop();
  process.env = { ...saved };
});

/** A school grant with the ISSUED event its history rules require. */
async function grant(
  principalId: string,
  operation: string,
  parentGrantId: string | null = null,
  grantedBy: string = namer,
): Promise<string> {
  const intentId = randomUUID();
  const from = new Date('2020-01-01T00:00:00Z');
  return db.prisma.$transaction(async (tx) => {
    const row = await tx.access_grants.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        principal_id: principalId,
        scope_kind: 'SCHOOL',
        operations: [operation],
        effective_from: from,
        effective_to: new Date('2040-01-01T00:00:00Z'),
        status: 'ACTIVE',
        parent_grant_id: parentGrantId,
        granted_by: grantedBy,
        intent_id: intentId,
        request_digest: digest,
        grant_key: createHash('sha256').update(intentId).digest('hex'),
      },
    });
    await tx.access_grant_events.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        grant_id: row.id,
        kind: 'ISSUED',
        to_version: 1,
        effective_at: from,
        actor_id: grantedBy,
        intent_id: intentId,
        request_digest: digest,
        reason: 'school decision',
      },
    });
    return row.id;
  });
}

async function seed() {
  const prisma = db.prisma;
  await prisma.$executeRaw`INSERT INTO public.tenants (id, name, type, slug, country_code)
    VALUES (${tenantId}::uuid, 'Policy proof', 'school', ${`p-${tenantId}`}, 'KE')`;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`INSERT INTO public.organizations (id, tenant_id, name, type)
      VALUES (${organizationId}::uuid, ${tenantId}::uuid, 'Policy school', 'school')`;
    await tx.$executeRaw`INSERT INTO public.schools (tenant_id, organization_id, name, type, level)
      VALUES (${tenantId}::uuid, ${organizationId}::uuid, 'Policy school', 'k12', 'secondary')`;
  });
  for (const id of [drafter, approver, unnamed, namer, founder]) {
    await prisma.$executeRaw`INSERT INTO auth.users (id) VALUES (${id}::uuid)`;
    await prisma.$executeRaw`INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
      VALUES (${id}::uuid, ${tenantId}::uuid, ${`${id}@example.invalid`}, 'Policy', 'Proof')`;
    await prisma.profiles.upsert({
      where: { id },
      create: {
        id,
        tenant_id: tenantId,
        organization_id: organizationId,
        status: 'active',
      },
      update: {
        tenant_id: tenantId,
        organization_id: organizationId,
        status: 'active',
      },
    });
    await prisma.$executeRaw`INSERT INTO public.user_roles (user_id, tenant_id, organization_id, role)
      VALUES (${id}::uuid, ${tenantId}::uuid, ${organizationId}::uuid, 'teacher')`;
  }
  const issuer = await grant(
    namer,
    'progression.policy.approver.issue',
    null,
    founder,
  );
  await grant(drafter, 'progression.policy.approve', issuer);
  for (const person of [drafter, approver])
    await grant(person, approverOperation('progression.policy'));
}

async function publisher() {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ProgressionPolicyVersionsService,
      NamedApproverService,
      { provide: PrismaService, useValue: db.prisma },
    ],
  }).compile();
  const contextId = ContextIdFactory.create();
  moduleRef.registerRequestByContextId(
    { user: { tenant_id: tenantId } },
    contextId,
  );
  return moduleRef.resolve(ProgressionPolicyVersionsService, contextId);
}

const record = {
  reason_ref: 'school/decision-reason-1',
  evidence_ref: 'school/recorded-evidence-1',
  provenance_ref: 'school/evidence-source-1',
};
const actor = (actorId: string) => ({ tenantId, organizationId, actorId });

it('drafts, refuses the drafter and an unnamed person, and is approved by a second named person on PostgreSQL', async () => {
  const service = await publisher();
  await service.draft(actor(drafter), {
    ...record,
    intent_id: randomUUID(),
    effective_from: '2027-01-01',
    effective_to: null,
    rule_ref: 'school/rule-v1',
    required_evidence: ['final_results'],
    notice_ref: 'school/notice-v1',
    appeal_ref: 'school/appeal-v1',
  });
  const [draft] = await db.prisma.progression_policy_versions.findMany({
    where: { tenant_id: tenantId, organization_id: organizationId },
  });
  expect(draft).toMatchObject({ status: 'draft', drafted_by: drafter });

  const approval = {
    ...record,
    intent_id: randomUUID(),
    draft_id: draft.id,
    base_version_id: null,
  };
  await expect(service.approve(actor(drafter), approval)).rejects.toMatchObject(
    { response: { code: 'APPROVER_OWN_WORK' } },
  );
  await expect(service.approve(actor(unnamed), approval)).rejects.toMatchObject(
    { response: { code: 'APPROVER_NOT_NAMED' } },
  );

  const published = await service.approve(actor(approver), approval);
  expect(published).toMatchObject({ id: draft.id, status: 'approved' });
  expect(await service.approve(actor(approver), approval)).toEqual(published);
  await expect(service.list(actor(drafter))).resolves.toMatchObject({
    data: [{ id: draft.id, status: 'approved' }],
    complete: true,
    next_cursor: null,
  });
  const row = await db.prisma.progression_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      id: draft.id,
    },
  });
  expect(row).toMatchObject({ drafted_by: drafter, approved_by: approver });
  await expect(
    db.prisma.progression_policy_intents.count({
      where: { tenant_id: tenantId, organization_id: organizationId },
    }),
  ).resolves.toBe(2);

  // A supersession moves the live row; the replay still answers what it answered.
  await db.prisma.progression_policy_versions.updateMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      id: draft.id,
    },
    data: { status: 'superseded', effective_to: new Date('2027-06-01') },
  });
  expect(await service.approve(actor(approver), approval)).toEqual(published);
});

it('lets a school-named person with no operation grant draft, read and list on PostgreSQL', async () => {
  const service = await publisher();
  const drafted = await service.draft(actor(approver), {
    ...record,
    intent_id: randomUUID(),
    effective_from: '2028-01-01',
    effective_to: null,
    rule_ref: 'school/rule-v2',
    required_evidence: ['final_results'],
    notice_ref: 'school/notice-v2',
    appeal_ref: 'school/appeal-v2',
  });
  expect(drafted).toMatchObject({ version: 2, status: 'draft' });
  await expect(service.list(actor(approver))).resolves.toMatchObject({
    data: [{ version: 1 }, { version: 2 }],
    complete: true,
  });
  await expect(
    service.draft(actor(unnamed), {
      ...record,
      intent_id: randomUUID(),
      effective_from: '2029-01-01',
      effective_to: null,
      rule_ref: 'school/rule-v3',
      required_evidence: ['final_results'],
      notice_ref: 'school/notice-v3',
      appeal_ref: 'school/appeal-v3',
    }),
  ).rejects.toMatchObject({ code: 'PROGRESSION.CAPABILITY.NOT_GRANTED' });
});
