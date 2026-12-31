/**
 * Feature 24 FR-001 (BP-ACADEMIC-LEVEL-001): publishing and superseding a level
 * structure through the service, on the replayed migration chain with the real
 * client. Model mocks accept any nested input; the database client does not.
 */
import { randomUUID } from 'node:crypto';
import {
  admittedCurriculumVariant,
  classifySchool,
  signUpSchool,
  startWholeChain,
} from '../common/testing/whole-chain-school.spec-helper';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';

jest.setTimeout(240_000);

let db: ReleaseAuthorityDb;

beforeAll(async () => {
  db = await startWholeChain();
});
afterAll(async () => {
  await db?.stop();
});

const levels = (...codes: string[]) =>
  codes.map((code, index) => ({
    code,
    name: `Level ${code}`,
    ordinal: index + 1,
  }));

it('FR-001 publishes then supersedes, and every level carries the tenant and school of its structure', async () => {
  const { prisma } = db;
  const { person, tenant, school } = await signUpSchool(prisma);
  const variant = await admittedCurriculumVariant(prisma);
  await classifySchool(prisma, tenant, school);
  const service = new LocalePolicyLevelStructureService(prisma);
  const actor = {
    tenantId: tenant,
    actorId: person,
    scope: { tenantWide: false, organizationIds: [school] },
  };

  const first = await service.create(actor, {
    intent_id: randomUUID(),
    organization_id: school,
    schema_variant_id: variant.id,
    effective_from: '2020-01-01',
    levels: levels('P1', 'P2'),
  });
  const second = await service.supersede(actor, first.id, school, {
    intent_id: randomUUID(),
    base_version_no: 1,
    schema_variant_id: variant.id,
    effective_from: '2021-01-01',
    levels: levels('G1'),
  });

  const stored = await prisma.academic_levels.findMany({
    where: { structure_id: { in: [first.id, second.id] } },
    select: {
      code: true,
      tenant_id: true,
      organization_id: true,
      structure_id: true,
    },
    orderBy: { code: 'asc' },
  });
  const owned = { tenant_id: tenant, organization_id: school };
  expect(stored).toEqual([
    { code: 'G1', ...owned, structure_id: second.id },
    { code: 'P1', ...owned, structure_id: first.id },
    { code: 'P2', ...owned, structure_id: first.id },
  ]);
  expect([second.version_no, second.prior_version_id]).toEqual([2, first.id]);
});
