import { Prisma } from '@prisma/client';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../common/validation/brightpath-validation.pipe';
import {
  featureDtoFindings,
  moduleControllers,
} from '../common/testing/feature-route-dto-census.spec-helper';
import {
  keysetTable,
  listHandlers,
  proveListPaging,
  seededId,
  vocabularyFindings,
  type ListDriver,
  type PageView,
} from '../common/testing/feature-list-proof.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { LocalePolicyModule } from './locale-policy.module';
import { publishedChoices } from './locale-policy-school-variants.controller';
import { variantsForInstitution } from '../settings/locale-policy.helper';
import { listStructures } from './locale-policy-level-structure.helper';
import { subjectsInForce } from './locale-policy-in-force.helper';
import { listSubjects } from './locale-policy-subject.helper';

/**
 * Feature 24 FR-002 (BP-GLOBAL-AC-002), proven over the LIVE route metadata of
 * every controller LocalePolicyModule registers (level structures, subjects,
 * settings, rights cases and erasure): each input is a bounded class-validator
 * DTO or a piped UUID, the strict global pipe refuses an unknown field of
 * every reachable DTO before any handler runs and never echoes it, every
 * enumerated input is a closed IsIn/IsEnum vocabulary the real pipe enforces,
 * and every list route is DRIVEN through its real query helper over cap+1
 * rows: at most 100 per page, completeness truthful at 99, 100 and 101 rows.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const at = new Date('2026-11-10T00:00:00.000Z');

const asString = (c: string | number | undefined) =>
  typeof c === 'string' ? c : undefined;
const pageView = (
  list: Array<{ id: string }>,
  page: { meta: { nextCursor: string | null; complete: boolean } },
  takes: number[],
): PageView => {
  expect(page.meta.complete).toBe(page.meta.nextCursor === null);
  return {
    ids: list.map((d) => d.id),
    hasMore: !page.meta.complete,
    nextCursor: page.meta.nextCursor,
    takes,
  };
};

const structures: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    Array.from({ length: total }, (_, i) => ({
      id: seededId(i),
      organization_id: SCHOOL,
      institution_type: 'primary',
      schema_variant_id: null,
      version_no: i + 1,
      status: 'current',
      effective_from: at,
      effective_to: null,
      prior_version_id: null,
      academic_levels: [],
    })),
    'id',
  );
  const page = await listStructures(
    { academic_level_structures: { findMany: table.findMany } } as never,
    TENANT,
    SCHOOL,
    limit ?? 25,
    asString(cursor),
  );
  return pageView(page.data, page, table.takes);
};

const subjects: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    Array.from({ length: total }, (_, i) => ({
      id: seededId(i),
      subject_key: seededId(i),
      organization_id: SCHOOL,
      code: `c${i}`,
      name: `Subject ${i}`,
      curriculum_version: null,
      schema_variant_id: null,
      status: 'active',
      version_no: 1,
      prior_version_id: null,
    })),
    'id',
  );
  const page = await listSubjects(
    { academic_subject_versions: { findMany: table.findMany } } as never,
    { tenantId: TENANT, organizationId: SCHOOL },
    limit ?? 25,
    asString(cursor),
    false,
  );
  return pageView(page.data, page, table.takes);
};

const subjectsInForceDriver: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    Array.from({ length: total }, (_, i) => ({
      id: seededId(i),
      subject_key: seededId(i),
      organization_id: SCHOOL,
      code: `c${i}`,
      name: `Subject ${i}`,
      curriculum_version: '2027',
      schema_variant_id: null,
      status: 'active',
      version_no: 1,
      prior_version_id: null,
      effective_from: at,
      effective_to: null,
    })),
    'id',
  );
  const db: Parameters<typeof subjectsInForce>[0] = Object.assign(
    Object.create(PrismaService.prototype),
    { academic_subject_versions: { findMany: table.findMany } },
  );
  const page = await subjectsInForce(
    db,
    { tenantId: TENANT, organizationId: SCHOOL },
    '2026-11-10',
    limit ?? 25,
    asString(cursor),
  );
  return pageView(page.data, page, table.takes);
};

const schoolVariants: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    Array.from({ length: total }, (_, i) => ({
      id: seededId(i),
      effective_from: at,
    })),
    'id',
  );
  const db = await prismaStub({
    $queryRaw: (parts: TemplateStringsArray, ...args: Prisma.Sql[]) => {
      const query = Prisma.sql(parts, ...args);
      const take = Number(query.values.at(-1));
      const gt = cursor ? query.values.at(-2) : undefined;
      expect(gt).toBe(cursor);
      return table.findMany({ take, where: cursor ? { id: { gt } } : {} });
    },
  });
  const page = await publishedChoices(db, 'PRIMARY', limit, asString(cursor));
  return pageView(page.data, page, table.takes);
};

const DRIVEN: Record<string, ListDriver> = {
  'LocalePolicySchoolVariantsController.list': schoolVariants,
  'LocalePolicyLevelStructureController.list': structures,
  'LocalePolicySubjectController.list': subjects,
  'LocalePolicySubjectInForceController.inForce': subjectsInForceDriver,
};
/** The settings view answers one unpaged variant collection with `truncated`. */
const UNPAGED = ['LocalePolicySettingsController.view'];

async function variantView(total: number) {
  const findMany = jest.fn().mockResolvedValue(
    Array.from({ length: Math.min(total, 101) }, (_, i) => ({
      id: `v-${i}`,
      kind: 'curriculum',
      code: `c-${i}`,
      name: 'Variant',
      version: '1',
      status: 'admitted',
      admitted_by_decision: true,
    })),
  );
  const view = await variantsForInstitution(
    await prismaStub({
      institution_schema_variants: { findMany },
      institution_schema_variant_publications: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    }),
    'primary',
  );
  return { view, findMany };
}

describe('feature 24 BP-GLOBAL-AC-002 FR-002 locale-policy endpoint inputs', () => {
  it('feature 24 BP-GLOBAL-AC-002 FR-002: every locale-policy endpoint takes a bounded whitelisted DTO or piped id, unknown fields are refused before the handler without echo, enumerated inputs are closed IsIn/IsEnum vocabularies refused out of vocabulary by the real pipe, and every list is driven through its real query helper: capped at 100 with truthful completeness', async () => {
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const controllers = moduleControllers(LocalePolicyModule);
    expect(controllers.length).toBe(6);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(17);
    expect(dtos.size).toBeGreaterThanOrEqual(14);
    expect(findings).toEqual([]);

    // Every list handler of the module is driven; none is skipped silently.
    expect(listHandlers(controllers)).toEqual(
      [...Object.keys(DRIVEN), ...UNPAGED].sort(),
    );
    for (const [name, drive] of Object.entries(DRIVEN))
      await proveListPaging(name, drive);

    // The unpaged settings view really holds its 100-item cap and declares
    // truncation: false at 99 and at exactly 100, true at 101.
    for (const [total, count, truncated] of [
      [99, 99, false],
      [100, 100, false],
      [101, 100, true],
    ] as const) {
      const { view, findMany } = await variantView(total);
      expect(view.variants).toHaveLength(count);
      expect(view.truncated).toBe(truncated);
      expect(findMany.mock.calls[0][0].take).toBe(101);
    }

    // Every enumerated input is a closed vocabulary the real pipe enforces.
    const vocabulary = await vocabularyFindings(routes);
    expect(vocabulary.findings).toEqual([]);
    expect(vocabulary.probed).toEqual([
      'LocalePolicyOpenRightsCaseDto.channel',
      'LocalePolicyOpenRightsCaseDto.requester_kind',
      'LocalePolicyOpenRightsCaseDto.right_kind',
    ]);
  });
});
