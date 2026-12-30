import { randomUUID } from 'node:crypto';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { NoNamedApprover } from './locale-policy-authority.ports';
import { legalHoldScenarios } from './locale-policy-legal-hold.scenarios.spec-helper';
import { memoryDb } from './locale-policy-memory-db.spec-helper';

const uniques = {
  privacy_legal_hold_publications: [['hold_id'], ['draft_id']],
  privacy_legal_hold_lifts: [['hold_id']],
  locale_policy_effect_intents: [
    ['tenant_id', 'organization_id', 'operation', 'intent_id'],
  ],
};

describe('J128 legal hold lifecycle', () => {
  const memory = memoryDb(uniques);
  let prisma: PrismaService;
  beforeAll(async () => {
    prisma = await prismaStub(memory.db);
  });
  legalHoldScenarios(
    () => prisma,
    (tenantId = randomUUID()) =>
      Promise.resolve({ tenantId, organizationId: randomUUID() }),
  );

  it('[AC2] the default approver port refuses everyone', async () => {
    await expect(new NoNamedApprover().isNamedApprover()).resolves.toBe(false);
  });
});
