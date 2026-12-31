/**
 * FR-021-AC-003: the publication duties list and open assessments of both
 * kinds. The define handler, the list handler and the approval detail handler
 * run behind their real grant guards over one in-memory store.
 */
import { NotFoundException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { AcademicStructureController } from '../academic/academic-structure.controller';
import { AssessmentDefinitionBindingService } from '../academic/assessment-definition-binding.service';
import {
  COHORT,
  ORG,
  SIBLING_COHORT,
  SIBLING_ORG,
  SUBJECT,
  TENANT,
  defineDto,
  makeTx,
  seedWorld,
} from '../academic/academic-structure-wired.spec-helper';
import { FakeAcademicDb } from '../academic-publication/academic-publication.spec-helper';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { GradesAssessmentDetailService } from '../grades/grades-assessment-detail.service';
import { GradeAssessmentDetailReadGuard } from '../grades/grades-assessment-detail-read.guard';
import { GradesVerificationController } from '../grades/grades-verification.controller';
import { AssessmentListReadGuard } from './assessments-list-read.guard';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';

const ADMIN = '40000000-0000-4000-8000-0000000000ad';
const OTHER_TENANT = '10000000-0000-4000-8000-0000000000ff';
const LEGACY = '00000000-0000-4000-8000-000000000001';

type Where = Record<string, unknown>;

function matches(row: Where, where: Where = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'AND')
      return ([] as Where[])
        .concat(cond as Where)
        .every((w) => matches(row, w));
    const value = row[key];
    if (cond === null || typeof cond !== 'object')
      return (value ?? null) === cond;
    const test = cond as Where;
    if ('in' in test) return (test.in as unknown[]).includes(value);
    if ('gt' in test) return String(value) > String(test.gt);
    if ('some' in test) return Array.isArray(value) && value.length > 0;
    return true;
  });
}

/** One store: the define path's tables, the grant tables and the list reads. */
function world() {
  const seed = seedWorld();
  const tx = makeTx(seed);
  const grants = new FakeAcademicDb();
  grants.tables.tenants = [{ id: TENANT, status: 'active', is_active: true }];
  grants.tables.profiles = [
    { id: ADMIN, tenant_id: TENANT, organization_id: ORG, school_id: null },
  ];
  grants.tables.organizations = [
    {
      id: ORG,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
  ];
  grants.tables.access_grants = [
    {
      id: '88888888-8888-4888-8888-888888888881',
      tenant_id: TENANT,
      scope_kind: 'SCHOOL',
      organization_id: ORG,
      principal_id: ADMIN,
      role: 'school_administrator',
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 86_400_000),
      effective_to: null,
    },
  ];
  const legacy = [
    {
      id: LEGACY,
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
      name: 'Legacy test',
      created_at: new Date('2026-12-01T00:00:00Z'),
      due_date: null,
    },
  ];
  const definitions = () =>
    (seed.definitions as Where[]).map((d) => ({
      ...d,
      subjects: { id: SUBJECT, name: 'Mathematics', code: 'MATH' },
      classes: { id: d.cohort_id, name: 'Form 2' },
      terms: { name: 'Term 1', is_current: true },
      assessment_definition_versions: (seed.versions as Where[]).filter(
        (v) => v.definition_id === d.id,
      ),
    }));
  const reads: Record<string, unknown> = {
    assessments: {
      count: ({ where }: { where: Where }) =>
        Promise.resolve(legacy.filter((a) => matches(a, where)).length),
      findMany: ({ where }: { where: Where }) =>
        Promise.resolve(legacy.filter((a) => matches(a, where))),
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(legacy.find((a) => matches(a, where)) ?? null),
    },
    assessment_definitions: {
      ...tx.assessment_definitions,
      count: ({ where }: { where: Where }) =>
        Promise.resolve(definitions().filter((d) => matches(d, where)).length),
      findMany: ({ where, take }: { where: Where; take?: number }) =>
        Promise.resolve(
          definitions()
            .filter((d) => matches(d, where))
            .sort((a, b) =>
              String((a as Where).id).localeCompare(String((b as Where).id)),
            )
            .slice(0, take),
        ),
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(definitions().find((d) => matches(d, where)) ?? null),
    },
  };
  const prisma: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_, key: string) => {
        if (key === 'then') return undefined;
        if (key === '$transaction')
          return (work: (db: unknown) => unknown) => work(prisma);
        // The grant guards read grants from the grant store, not the define
        // path's empty seed table.
        if (key === 'access_grants') return grants.asPrisma().access_grants;
        return (
          reads[key] ??
          (tx as Where)[key] ??
          (grants as unknown as Where)[key] ??
          (grants.asPrisma() as unknown as Where)[key]
        );
      },
    },
  );
  return { seed, prisma: prisma as never };
}

const request = () =>
  ({
    user: { sub: ADMIN, tenant_id: TENANT },
    authorizedRoles: [],
    params: {},
    query: {},
    body: {},
    headers: {},
  }) as Record<string, unknown>;

const context = (
  req: object,
  controller: { prototype: object },
  method: string,
) =>
  ({
    getClass: () => controller,
    getHandler: () => (controller.prototype as Where)[method],
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;

async function define(store: ReturnType<typeof world>, component: string) {
  const req = request();
  // The seeded grading policy weighs the two components differently.
  req.body = defineDto({
    component_key: component,
    weight: component === 'exam' ? '70' : '30',
  });
  await new SchoolCapabilityGuard(new Reflector(), store.prisma).canActivate(
    context(req, AcademicStructureController, 'define'),
  );
  return new AcademicStructureController(
    new AssessmentDefinitionBindingService(store.prisma),
  ).define(req as never, req.body as never, `define-${component}-key`);
}

async function list(
  store: ReturnType<typeof world>,
  limit = 100,
  after?: string,
) {
  const req = request();
  await new AssessmentListReadGuard(new Reflector(), store.prisma).canActivate(
    context(req, AssessmentsReadController, 'findAll'),
  );
  const controller = new AssessmentsReadController(
    new AssessmentsService(store.prisma, {} as never),
  );
  return controller.findAll(
    undefined as never,
    undefined as never,
    undefined as never,
    undefined as never,
    undefined as never,
    limit,
    after as never,
    req as never,
  ) as Promise<{
    data: Where[];
    meta: { total: number; hasMore: boolean; nextCursor: string | null };
  }>;
}

async function detail(store: ReturnType<typeof world>, id: string) {
  const req = request();
  req.params = { id };
  await new GradeAssessmentDetailReadGuard(
    new Reflector(),
    store.prisma,
  ).canActivate(
    context(req, GradesVerificationController, 'getAssessmentDetail'),
  );
  const controller = Object.create(
    GradesVerificationController.prototype,
  ) as GradesVerificationController;
  Object.assign(controller, {
    assessmentDetail: new GradesAssessmentDetailService(
      store.prisma,
      {} as never,
    ),
  });
  return controller.getAssessmentDetail(
    id,
    req as never,
  ) as unknown as Promise<Where>;
}

/** A sibling school's definition and another tenant's, written directly. */
function foreignDefinitions(store: ReturnType<typeof world>) {
  const ids = { sibling: randomUUID(), otherTenant: randomUUID() };
  for (const [id, tenant_id, organization_id, cohort_id] of [
    [ids.sibling, TENANT, SIBLING_ORG, SIBLING_COHORT],
    [ids.otherTenant, OTHER_TENANT, ORG, COHORT],
  ]) {
    store.seed.definitions.push({
      id,
      tenant_id,
      organization_id,
      cohort_id,
      subject_id: SUBJECT,
      component_key: 'foreign',
    });
    store.seed.versions.push({
      id: randomUUID(),
      definition_id: id,
      version: 1,
      max_score: '10',
      weight: '1',
    });
  }
  return ids;
}

describe('BP-GRADE-APPROVE-001 FR-021 publication lists read both kinds', () => {
  it('BP-GRADE-APPROVE-001 FR-021 an assessment defined by a grant-only person is listed and opens; foreign ones are not', async () => {
    const store = world();
    const defined = await define(store, 'test');
    const foreign = foreignDefinitions(store);
    const id = String((store.seed.definitions[0] as Where).id);
    expect(defined).toMatchObject({ version: 1 });

    const page = await list(store);
    expect(page.data.map((row) => [row.name, row.type])).toEqual([
      ['Legacy test', undefined],
      ['test', 'definition'],
    ]);
    expect(page.meta).toMatchObject({ total: 2, hasMore: false });

    await expect(detail(store, id)).resolves.toMatchObject({
      id,
      name: 'test',
      subject_name: 'Mathematics',
      class_name: 'Form 2',
    });
    await expect(detail(store, foreign.sibling)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(detail(store, foreign.otherTenant)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('BP-GRADE-APPROVE-001 FR-021 a definitions cursor naming another school pages like one naming no row', async () => {
    const store = world();
    await define(store, 'test');
    const after = `definitions:${foreignDefinitions(store).sibling}`;
    const withRow = await list(store, 100, after);
    const foreignAt = (store.seed.definitions as Where[]).findIndex((d) =>
      after.endsWith(String(d.id)),
    );
    store.seed.definitions.splice(foreignAt, 1);
    expect((await list(store, 100, after)).data).toEqual(withRow.data);
  });

  it('BP-GRADE-APPROVE-001 FR-021 pages the legacy list and then the definitions, each by its own cursor', async () => {
    const store = world();
    await define(store, 'test');
    await define(store, 'exam');

    const names: unknown[] = [];
    let after: string | undefined;
    for (let pages = 0; pages < 5; pages += 1) {
      const page = await list(store, 1, after);
      expect(page.data.length).toBeLessThanOrEqual(1);
      names.push(...page.data.map((row) => row.name));
      if (!page.meta.nextCursor) break;
      after = page.meta.nextCursor;
    }
    expect([...names].sort()).toEqual(['Legacy test', 'exam', 'test']);
    expect(names[0]).toBe('Legacy test');
  });
});
