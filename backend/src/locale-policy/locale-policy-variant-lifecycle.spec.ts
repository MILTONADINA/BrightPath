import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { NoControlPlaneAuthority } from './locale-policy-authority.ports';
import { memoryDb } from './locale-policy-memory-db.spec-helper';
import { variantScenarios } from './locale-policy-variant-lifecycle.scenarios.spec-helper';

const uniques = {
  institution_schema_variants: [['kind', 'code', 'version']],
  institution_schema_variant_publications: [
    ['draft_id'],
    ['supersedes_variant_id'],
  ],
  locale_policy_control_intents: [['actor_id', 'operation', 'intent_id']],
};

describe('J126 schema variant lifecycle', () => {
  const memory = memoryDb(uniques);
  let prisma: PrismaService;
  beforeAll(async () => {
    prisma = await prismaStub(memory.db);
  });
  variantScenarios(() => prisma);

  it('[AC2] the default authority port refuses everyone', async () => {
    const port = new NoControlPlaneAuthority();
    await expect(port.mayDraft()).resolves.toBe(false);
    await expect(port.mayApprove()).resolves.toBe(false);
  });
});
