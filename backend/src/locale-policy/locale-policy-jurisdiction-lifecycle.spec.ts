import { randomUUID } from 'node:crypto';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { resolveJurisdiction } from '../settings/locale-policy.helper';
import { jurisdictionScenarios } from './locale-policy-jurisdiction-lifecycle.scenarios.spec-helper';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import { memoryDb } from './locale-policy-memory-db.spec-helper';
import {
  APPROVER,
  DRAFTER,
  openFence,
  operators,
} from './locale-policy-variant-lifecycle.scenarios.spec-helper';

const uniques = {
  jurisdiction_profiles: [['tenant_id', 'matrix_version']],
  jurisdiction_profile_publications: [['draft_id'], ['supersedes_profile_id']],
  locale_policy_jurisdiction_intents: [
    ['tenant_id', 'actor_id', 'operation', 'intent_id'],
  ],
};

// No unique key here: a row of another tenant that the schema's keys would
// refuse shows that the predicates alone keep the tenants apart.
describe('J127 tenant predicates the schema also enforces', () => {
  it('[LC-007] publication rows of another tenant never decide this tenant', async () => {
    const memory = memoryDb();
    const prisma = await prismaStub(memory.db);
    const [tenant, other] = [randomUUID(), randomUUID()];
    memory.rowsOf('tenants').push({ id: tenant }, { id: other });
    const service = new LocalePolicyJurisdictionLifecycleService(
      prisma,
      operators,
      openFence,
    );
    const draft = await service.draft(DRAFTER, {
      intent_id: 'intent-planted-0001',
      tenant_id: tenant,
      country_code: 'ZZ',
      matrix_version: 'test-1',
      rights_deadline_policy_ref: 'test-matrix#rights',
      retention_policy_ref: 'test-matrix#retention',
      effective_from: '2026-01-01T00:00:00.000Z',
      reason: 'synthetic test record',
    });
    const planted = {
      tenant_id: other,
      effective_from: new Date('2999-01-01T00:00:00.000Z'),
    };
    const publications = memory.rowsOf('jurisdiction_profile_publications');
    publications.push({
      ...planted,
      id: randomUUID(),
      draft_id: draft.id,
      profile_id: randomUUID(),
      supersedes_profile_id: null,
    });
    const published = await service.publish(APPROVER, draft.id, {
      intent_id: 'intent-planted-0002',
      tenant_id: tenant,
      decision_ref: 'DEC',
    });
    publications.push({
      ...planted,
      id: randomUUID(),
      draft_id: randomUUID(),
      profile_id: published.profile_id,
      supersedes_profile_id: null,
    });
    const inForce = await resolveJurisdiction(prisma, tenant);
    expect(inForce?.matrix_version).toBe('test-1');
  });
});

describe('J127 jurisdiction profile lifecycle', () => {
  const memory = memoryDb(uniques);
  let prisma: PrismaService;
  beforeAll(async () => {
    prisma = await prismaStub(memory.db);
  });
  jurisdictionScenarios(
    () => prisma,
    async () => {
      const id = randomUUID();
      memory.rowsOf('tenants').push({ id });
      return id;
    },
  );
});
