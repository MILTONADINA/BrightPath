import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PublishCatalogueClosureDto } from './dto/tertiary-catalogue-publication.dto';
import { TertiaryCataloguePublicationController } from './tertiary-catalogue-publication.controller';
import { UniversityCataloguePublicationService } from './university-catalogue-publication.service';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-021 / BP-TERTIARY-CATALOGUE-PUBLICATION-001: catalogue closure publication
 * through the real controller route, DTO and service. The in-memory Prisma double
 * rolls every write back when the transaction throws, so each refusal is checked
 * for zero writes.
 */

type Row = Record<string, unknown>;

interface State {
  publications: Row[];
  courses: Row[];
  programmes: Row[];
  schools: Row[];
  audit: Row[];
  seq: number;
}

const TENANT = 'tenant-1';
const ACTOR = 'user-1';
const DRAFTER = 'drafter-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const CLOSURE_INTENT = 'intent-closure-v1-01';
const CLOSURE_V2_INTENT = 'intent-closure-v2-01';
const CLOSURE_UNREVIEWED_INTENT = 'intent-closure-unreviewed-01';
const CLOSURE_MISSING_INTENT = 'intent-closure-missing-01';
const CLOSURE_UNKNOWN_INTENT = 'intent-closure-unknown-01';
const CLOSURE_SELF_INTENT = 'intent-closure-self-01';
const CLOSURE_SCOPE_INTENT = 'intent-closure-scope-01';
const CLOSURE_DUP_INTENT = 'intent-closure-dup-01';

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object') {
      const c = cond as { in?: unknown[]; not?: unknown };
      if (c.in) return c.in.includes(row[key]);
      if (c.not !== undefined) return row[key] !== c.not;
    }
    return row[key] === cond;
  });
}

function buildPrisma(state: State) {
  const tx = {
    organizations: {
      findFirst: ({ where }: { where: Row }) =>
        state.schools.find((s) => matches(s, where)) ?? null,
    },
    tertiary_course_versions: {
      findMany: ({ where }: { where: Row }) =>
        state.courses.filter((c) => matches(c, where)),
    },
    tertiary_programme_versions: {
      findMany: ({ where }: { where: Row }) =>
        state.programmes.filter((p) => matches(p, where)),
    },
    tertiary_catalogue_publications: {
      findFirst: ({
        where,
        orderBy,
      }: {
        where: Row;
        orderBy?: { publication_version: 'desc' };
      }) => {
        const hits = state.publications.filter((p) => matches(p, where));
        if (orderBy) {
          hits.sort(
            (a, b) =>
              (b.publication_version as number) -
              (a.publication_version as number),
          );
        }
        return hits[0] ?? null;
      },
      create: ({ data }: { data: Row }) => {
        state.seq += 1;
        const row = { id: `publication-${state.seq}`, ...data };
        state.publications.push(row);
        return row;
      },
    },
    ...auditFactsFake(),
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        state.audit.push(data);
        return data;
      },
    },
  };
  return {
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
      const snapshot = structuredClone(state);
      try {
        return await fn(tx);
      } catch (error) {
        Object.assign(state, snapshot);
        throw error;
      }
    },
  };
}

async function setup() {
  const state: State = {
    publications: [],
    courses: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'MTH101',
        actor_id: DRAFTER,
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'PHY201',
        actor_id: DRAFTER,
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'STA201',
        actor_id: ACTOR,
      },
      {
        tenant_id: TENANT,
        organization_id: OTHER_SCHOOL,
        course_key: 'CHM301',
        actor_id: DRAFTER,
      },
    ],
    programmes: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_key: 'BSC-CS',
        actor_id: DRAFTER,
      },
    ],
    schools: [
      { id: SCHOOL, tenant_id: TENANT },
      { id: OTHER_SCHOOL, tenant_id: TENANT },
    ],
    audit: [],
    seq: 0,
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryCataloguePublicationController],
    providers: [
      UniversityCataloguePublicationService,
      { provide: TertiaryCapabilityGrants, useValue: { has: () => false } },
      { provide: PrismaService, useValue: buildPrisma(state) },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryCataloguePublicationController);
  const asPublisher = (school: string | null = null) =>
    universityTestRequest(TENANT, ACTOR, 'vice_chancellor', school);
  const asTenantWidePublisher = () =>
    universityTestRequest(TENANT, ACTOR, 'admin');
  const asRegistrar = (school: string) =>
    universityTestRequest(TENANT, DRAFTER, 'registrar', school);
  const closure = (overrides: Record<string, unknown>) =>
    ({
      intent_id: CLOSURE_INTENT,
      organization_id: SCHOOL,
      items: [
        { kind: 'course', id: 'MTH101', reviewed: true, depends_on: [] },
        {
          kind: 'course',
          id: 'PHY201',
          reviewed: true,
          depends_on: ['MTH101'],
        },
        {
          kind: 'programme',
          id: 'BSC-CS',
          reviewed: true,
          depends_on: ['PHY201'],
        },
      ],
      ...overrides,
    }) as PublishCatalogueClosureDto;
  return {
    state,
    controller,
    asPublisher,
    asTenantWidePublisher,
    asRegistrar,
    closure,
  };
}

function codeOf(error: unknown): string | undefined {
  return (error as { getResponse: () => { code?: string } }).getResponse().code;
}

describe('FR-021 catalogue closure publication (BP-TERTIARY-CATALOGUE-PUBLICATION-001)', () => {
  it('FR-021 publishes version 1 of a reviewed, dependency-closed manifest and audits it', async () => {
    const { state, controller, asPublisher, closure } = await setup();
    const result = await controller.publish(closure({}), asPublisher());
    expect(result).toMatchObject({
      status: 'published',
      organization_id: SCHOOL,
      publication_version: 1,
      item_count: 3,
    });
    expect(state.publications).toHaveLength(1);
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.catalogue.publication_created',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-021 publishes a later closure as the next version and keeps the prior publication', async () => {
    const { state, controller, asPublisher, closure } = await setup();
    await controller.publish(closure({}), asPublisher());
    const v2 = await controller.publish(
      closure({
        intent_id: CLOSURE_V2_INTENT,
        items: [
          { kind: 'course', id: 'MTH101', reviewed: true, depends_on: [] },
        ],
      }),
      asPublisher(),
    );
    expect(v2).toMatchObject({ publication_version: 2, item_count: 1 });
    expect(
      state.publications.map((p) => [p.publication_version, p.item_count]),
    ).toEqual([
      [1, 3],
      [2, 1],
    ]);
  });

  it('FR-021 refuses an unreviewed item and writes nothing', async () => {
    const { state, controller, asPublisher, closure } = await setup();
    const error = await controller
      .publish(
        closure({
          intent_id: CLOSURE_UNREVIEWED_INTENT,
          items: [
            { kind: 'course', id: 'MTH101', reviewed: false, depends_on: [] },
          ],
        }),
        asPublisher(),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(codeOf(error)).toBe('CATALOGUE_COMPONENT_UNREVIEWED');
    expect(state.publications).toHaveLength(0);
    expect(state.audit).toHaveLength(0);
  });

  it('FR-021 refuses a dependency that is not named in the manifest, refusing the whole closure', async () => {
    const { state, controller, asPublisher, closure } = await setup();
    const error = await controller
      .publish(
        closure({
          intent_id: CLOSURE_MISSING_INTENT,
          items: [
            {
              kind: 'course',
              id: 'PHY201',
              reviewed: true,
              depends_on: ['MTH101'],
            },
          ],
        }),
        asPublisher(),
      )
      .catch((e: unknown) => e);
    expect(codeOf(error)).toBe('CATALOGUE_DEPENDENCY_MISSING');
    expect(state.publications).toHaveLength(0);
  });

  it('FR-021 refuses a manifest item that has no draft version in the school', async () => {
    const { state, controller, asPublisher, closure } = await setup();
    const error = await controller
      .publish(
        closure({
          intent_id: CLOSURE_UNKNOWN_INTENT,
          items: [
            { kind: 'course', id: 'NOPE999', reviewed: true, depends_on: [] },
          ],
        }),
        asPublisher(),
      )
      .catch((e: unknown) => e);
    expect(codeOf(error)).toBe('CATALOGUE_ITEM_UNKNOWN');
    expect(state.publications).toHaveLength(0);
  });

  it('FR-021 refuses a publisher who authored a draft in the manifest', async () => {
    const { state, controller, asPublisher, closure } = await setup();
    const error = await controller
      .publish(
        closure({
          intent_id: CLOSURE_SELF_INTENT,
          items: [
            { kind: 'course', id: 'STA201', reviewed: true, depends_on: [] },
          ],
        }),
        asPublisher(),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(codeOf(error)).toBe('CATALOGUE_PUBLISHER_AUTHORITY_REFUSED');
    expect(state.publications).toHaveLength(0);
  });

  it('FR-021 refuses a drafting registrar who lacks publisher authority', async () => {
    const { state, controller, asRegistrar, closure } = await setup();
    const error = await controller
      .publish(
        closure({ intent_id: CLOSURE_MISSING_INTENT }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(codeOf(error)).toBe('CATALOGUE_PUBLISHER_AUTHORITY_REFUSED');
    expect(state.publications).toHaveLength(0);
  });

  it('FR-021 refuses a publisher scoped to another school with zero writes', async () => {
    const { state, controller, asPublisher, closure } = await setup();
    const error = await controller
      .publish(
        closure({
          intent_id: CLOSURE_SCOPE_INTENT,
          organization_id: OTHER_SCHOOL,
          items: [
            { kind: 'course', id: 'CHM301', reviewed: true, depends_on: [] },
          ],
        }),
        asPublisher(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(codeOf(error)).toBe('CATALOGUE_PUBLICATION_SCHOOL_SCOPE_REFUSED');
    expect(state.publications).toHaveLength(0);
  });

  it('FR-021 replays the same intent and refuses reuse for a different manifest', async () => {
    const { state, controller, asTenantWidePublisher, closure } = await setup();
    const first = await controller.publish(
      closure({}),
      asTenantWidePublisher(),
    );
    const replay = await controller.publish(
      closure({}),
      asTenantWidePublisher(),
    );
    expect(first.status).toBe('published');
    expect(replay).toMatchObject({
      status: 'replayed',
      publication_version: 1,
    });
    expect(state.publications).toHaveLength(1);
    const reused = await controller
      .publish(
        closure({
          items: [
            { kind: 'course', id: 'MTH101', reviewed: true, depends_on: [] },
          ],
        }),
        asTenantWidePublisher(),
      )
      .catch((e: unknown) => e);
    expect(reused).toBeInstanceOf(ConflictException);
    expect(codeOf(reused)).toBe('INTENT_ID_REUSED');
  });

  it('FR-021 refuses a manifest that names the same item twice', async () => {
    const { controller, asPublisher, closure } = await setup();
    const error = await controller
      .publish(
        closure({
          intent_id: CLOSURE_DUP_INTENT,
          items: [
            { kind: 'course', id: 'MTH101', reviewed: true, depends_on: [] },
            { kind: 'course', id: 'MTH101', reviewed: true, depends_on: [] },
          ],
        }),
        asPublisher(),
      )
      .catch((e: unknown) => e);
    expect(codeOf(error)).toBe('CATALOGUE_ITEM_DUPLICATE');
  });

  it('FR-021 DTO rejects an empty manifest and an unknown item kind', () => {
    const dto = plainToInstance(PublishCatalogueClosureDto, {
      intent_id: CLOSURE_INTENT,
      organization_id: '3d0c5f7a-1b2c-4d5e-8f90-123456789abc',
      items: [{ kind: 'faculty', id: 'X1', reviewed: true, depends_on: [] }],
    });
    const failures = validateSync(dto, { whitelist: true });
    expect(failures.length).toBeGreaterThan(0);
    const empty = plainToInstance(PublishCatalogueClosureDto, {
      intent_id: CLOSURE_INTENT,
      organization_id: '3d0c5f7a-1b2c-4d5e-8f90-123456789abc',
      items: [],
    });
    expect(validateSync(empty).map((e) => e.property)).toContain('items');
  });
});
