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
import { CreateProgrammeDraftVersionDto } from './dto/tertiary-programme-draft.dto';
import { TertiaryProgrammeDraftController } from './tertiary-programme-draft.controller';
import { UniversityProgrammeDraftService } from './university-programme-draft.service';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-019 / BP-TERTIARY-PROGRAMME-VERSION-001: immutable same-leaf programme draft
 * versions through the real controller route, DTO and service. The in-memory
 * Prisma double rolls every write back when the transaction throws, so each
 * refusal is checked for zero writes.
 */

type Row = Record<string, unknown>;

interface State {
  programmes: Row[];
  courses: Row[];
  schools: Row[];
  audit: Row[];
  seq: number;
}

const PROGRAMME = 'e0000000-0000-4000-8000-00000000000e';
const TENANT = 'tenant-1';
const ACTOR = 'user-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const PROG_V1_INTENT = 'intent-programme-v1-01';
const PROG_V2_INTENT = 'intent-programme-v2-01';
const PROG_OTHER_INTENT = 'intent-programme-other-01';
const PROG_CROSS_INTENT = 'intent-programme-cross-01';
const PROG_UNKNOWN_INTENT = 'intent-programme-unknown-01';
const PROG_NOPROV_INTENT = 'intent-programme-noprov-01';
const PROG_INTERVAL_INTENT = 'intent-programme-interval-01';
const PROG_SCOPE_INTENT = 'intent-programme-scope-01';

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
    academic_programs: {
      findFirst: ({ where }: { where: Row }) =>
        where.id === PROGRAMME ? { id: PROGRAMME } : null,
    },
    academic_programme_versions: {
      groupBy: () => [{ programme_id: PROGRAMME, _max: { version_no: 1 } }],
      findMany: () => [
        { programme_id: PROGRAMME, version_no: 1, draft_id: 'd' },
      ],
    },
    academic_programme_drafts: {
      findMany: () => [{ id: 'd', is_offered: true }],
    },
    organizations: {
      findFirst: ({ where }: { where: Row }) =>
        state.schools.find((s) => matches(s, where)) ?? null,
    },
    tertiary_course_versions: {
      findMany: ({ where }: { where: Row }) =>
        state.courses.filter((c) => matches(c, where)),
    },
    tertiary_programme_versions: {
      findFirst: ({ where }: { where: Row }) =>
        state.programmes.find((p) => matches(p, where)) ?? null,
      findMany: ({ where }: { where: Row }) =>
        state.programmes.filter((p) => matches(p, where)),
      create: ({ data }: { data: Row }) => {
        state.seq += 1;
        const row = { id: `programme-version-${state.seq}`, ...data };
        state.programmes.push(row);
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
    programmes: [],
    courses: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'MTH101',
        version: 1,
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'PHY201',
        version: 1,
      },
      {
        tenant_id: TENANT,
        organization_id: OTHER_SCHOOL,
        course_key: 'CHM301',
        version: 1,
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
    controllers: [TertiaryProgrammeDraftController],
    providers: [
      UniversityProgrammeDraftService,
      { provide: TertiaryCapabilityGrants, useValue: { has: () => false } },
      { provide: PrismaService, useValue: buildPrisma(state) },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryProgrammeDraftController);
  const asRegistrar = (school: string) =>
    universityTestRequest(TENANT, ACTOR, 'registrar', school);
  const asTenantWide = () => universityTestRequest(TENANT, ACTOR, 'admin');
  const draft = (overrides: Record<string, unknown>) =>
    ({
      intent_id: PROG_V1_INTENT,
      organization_id: SCHOOL,
      academic_program_id: PROGRAMME,
      programme_key: 'BSC-CS',
      base_version: 0,
      components: ['MTH101', 'PHY201'],
      rule_provenance: ['rule-catalogue-2027-01'],
      effective_from: '2027-01-01',
      effective_to: '2027-12-31',
      ...overrides,
    }) as CreateProgrammeDraftVersionDto;
  return { state, controller, asRegistrar, asTenantWide, draft };
}

function codeOf(error: unknown): string | undefined {
  return (error as { getResponse: () => { code?: string } }).getResponse().code;
}

describe('FR-019 immutable programme draft versions (BP-TERTIARY-PROGRAMME-VERSION-001)', () => {
  it('FR-019 creates version 1 with same-leaf components and audits it', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const result = await controller.createVersion(
      draft({}),
      asRegistrar(SCHOOL),
    );
    expect(result).toMatchObject({
      status: 'applied',
      programme_key: 'BSC-CS',
      organization_id: SCHOOL,
      version: 1,
    });
    expect(state.programmes).toHaveLength(1);
    expect(state.programmes[0]).toMatchObject({
      academic_program_id: PROGRAMME,
      components: ['MTH101', 'PHY201'],
      rule_provenance: ['rule-catalogue-2027-01'],
    });
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.programme_draft.version_created',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-019 supersedes the latest version and keeps the prior row unchanged', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    await controller.createVersion(draft({}), asRegistrar(SCHOOL));
    const v2 = await controller.createVersion(
      draft({
        intent_id: PROG_V2_INTENT,
        base_version: 1,
        effective_to: '2028-06-30',
      }),
      asRegistrar(SCHOOL),
    );
    expect(v2.version).toBe(2);
    expect(state.programmes.map((p) => [p.version, p.effective_to])).toEqual([
      [1, expect.any(Date)],
      [2, expect.any(Date)],
    ]);
    expect((state.programmes[0].effective_to as Date).toISOString()).toBe(
      '2027-12-31T00:00:00.000Z',
    );
  });

  it('FR-019 refuses a lagging base with a coded 409 and zero writes', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    await controller.createVersion(draft({}), asRegistrar(SCHOOL));
    const lagging = await controller
      .createVersion(
        draft({ intent_id: PROG_V2_INTENT, base_version: 0 }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(lagging).toBeInstanceOf(ConflictException);
    expect(codeOf(lagging)).toBe('STALE_PROGRAMME_BASE');
    expect(state.programmes).toHaveLength(1);
    expect(state.audit).toHaveLength(1);
  });

  it('FR-019 refuses a component that belongs to another school with zero writes', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const error = await controller
      .createVersion(
        draft({
          intent_id: PROG_CROSS_INTENT,
          components: ['MTH101', 'CHM301'],
        }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(codeOf(error)).toBe('PROGRAMME_COMPONENT_CROSS_LEAF');
    expect(state.programmes).toHaveLength(0);
    expect(state.audit).toHaveLength(0);
  });

  it('FR-019 refuses a component key the tenant never defined', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const error = await controller
      .createVersion(
        draft({
          intent_id: PROG_UNKNOWN_INTENT,
          components: ['NOPE999'],
        }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(codeOf(error)).toBe('PROGRAMME_COMPONENT_UNKNOWN');
    expect(state.programmes).toHaveLength(0);
  });

  it('FR-019 refuses a blank rule provenance reference rather than inferring it', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const error = await controller
      .createVersion(
        draft({ intent_id: PROG_NOPROV_INTENT, rule_provenance: [' '] }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(codeOf(error)).toBe('PROGRAMME_RULE_PROVENANCE_MISSING');
    expect(state.programmes).toHaveLength(0);
  });

  it('FR-019 refuses an interval whose end precedes its start', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const error = await controller
      .createVersion(
        draft({
          intent_id: PROG_INTERVAL_INTENT,
          effective_from: '2028-01-01',
          effective_to: '2027-01-01',
        }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(codeOf(error)).toBe('PROGRAMME_INTERVAL_INVALID');
    expect(state.programmes).toHaveLength(0);
  });

  it('FR-019 replays the same intent without a second write and refuses reuse for another programme', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const first = await controller.createVersion(
      draft({}),
      asRegistrar(SCHOOL),
    );
    const replay = await controller.createVersion(
      draft({}),
      asRegistrar(SCHOOL),
    );
    expect(first.status).toBe('applied');
    expect(replay).toMatchObject({ status: 'replayed', version: 1 });
    expect(state.programmes).toHaveLength(1);
    const reused = await controller
      .createVersion(
        draft({ intent_id: PROG_V1_INTENT, programme_key: 'BSC-MATH' }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(codeOf(reused)).toBe('INTENT_ID_REUSED');
  });

  it('FR-019 refuses a registrar writing to a school outside the role scope with zero writes', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const error = await controller
      .createVersion(
        draft({
          intent_id: PROG_SCOPE_INTENT,
          organization_id: OTHER_SCHOOL,
          components: ['CHM301'],
        }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(codeOf(error)).toBe('PROGRAMME_DRAFT_SCHOOL_SCOPE_REFUSED');
    expect(state.programmes).toHaveLength(0);
  });

  it('FR-019 accepts a tenant-wide administrator in any school of the tenant', async () => {
    const { controller, asTenantWide, draft } = await setup();
    const result = await controller.createVersion(
      draft({
        intent_id: PROG_OTHER_INTENT,
        organization_id: OTHER_SCHOOL,
        components: ['CHM301'],
      }),
      asTenantWide(),
    );
    expect(result).toMatchObject({ status: 'applied', version: 1 });
  });

  it('FR-019 DTO rejects a malformed date and an unvalidated programme key', () => {
    const dto = plainToInstance(CreateProgrammeDraftVersionDto, {
      intent_id: PROG_V1_INTENT,
      organization_id: '3d0c5f7a-1b2c-4d5e-8f90-123456789abc',
      programme_key: 'BAD KEY!',
      base_version: 0,
      effective_from: '01/01/2027',
    });
    const messages = validateSync(dto).map((e) => e.property);
    expect(messages).toEqual(
      expect.arrayContaining([
        'programme_key',
        'effective_from',
        'academic_program_id',
      ]),
    );
  });
});
