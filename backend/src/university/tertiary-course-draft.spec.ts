import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CreateCourseDraftVersionDto } from './dto/tertiary-course-draft.dto';
import { TertiaryCourseDraftController } from './tertiary-course-draft.controller';
import { UniversityCourseDraftService } from './university-course-draft.service';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-020 / BP-TERTIARY-COURSE-VERSION-001: immutable same-leaf course draft
 * versions through the real controller route, DTO and service. The in-memory
 * Prisma double implements only the calls the path makes and rolls every write
 * back when the transaction throws, so each refusal is checked for zero writes.
 */

type Row = Record<string, unknown>;

interface State {
  versions: Row[];
  schools: Row[];
  audit: Row[];
  seq: number;
}

const TENANT = 'tenant-1';
const ACTOR = 'user-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const LOAD = { credits: 3, contact_hours: 45 };
const COURSE_B_INTENT = 'intent-course-b-v1-01';
const COURSE_A_INTENT = 'intent-course-a-v1-01';
const COURSE_A2_INTENT = 'intent-course-a-v2-01';
const CROSS_LEAF_INTENT = 'intent-course-cross-01';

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
      findFirst: ({ where }: { where: Row }) =>
        state.versions.find((v) => matches(v, where)) ?? null,
      findMany: ({ where }: { where: Row }) =>
        state.versions.filter((v) => matches(v, where)),
      create: ({ data }: { data: Row }) => {
        state.seq += 1;
        const row = { id: `course-version-${state.seq}`, ...data };
        state.versions.push(row);
        return row;
      },
    },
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
    versions: [],
    schools: [
      { id: SCHOOL, tenant_id: TENANT },
      { id: OTHER_SCHOOL, tenant_id: TENANT },
    ],
    audit: [],
    seq: 0,
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryCourseDraftController],
    providers: [
      UniversityCourseDraftService,
      { provide: PrismaService, useValue: buildPrisma(state) },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryCourseDraftController);
  const asRegistrar = (school: string) =>
    universityTestRequest(TENANT, ACTOR, 'registrar', school);
  const asTenantWide = () => universityTestRequest(TENANT, ACTOR, 'admin');
  const draft = (overrides: Partial<CreateCourseDraftVersionDto>) =>
    ({
      intent_id: COURSE_B_INTENT,
      organization_id: SCHOOL,
      course_key: 'MTH101',
      base_version: 0,
      prerequisites: [],
      corequisites: [],
      equivalencies: [],
      load_units: LOAD,
      ...overrides,
    }) as CreateCourseDraftVersionDto;
  return { state, controller, asRegistrar, asTenantWide, draft };
}

function codeOf(error: unknown): string | undefined {
  return (error as { getResponse: () => { code?: string } }).getResponse().code;
}

describe('FR-020 same-leaf immutable course draft versions', () => {
  it('FR-020 creates version 1 of a course in the leaf school and audits it', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const result = await controller.createVersion(
      draft({ intent_id: COURSE_B_INTENT }),
      asRegistrar(SCHOOL),
    );
    expect(result).toMatchObject({
      status: 'applied',
      course_key: 'MTH101',
      organization_id: SCHOOL,
      version: 1,
    });
    expect(state.versions).toHaveLength(1);
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.course_draft.version_created',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-020 supersedes the latest version and keeps the prior row unchanged', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    await controller.createVersion(
      draft({ intent_id: COURSE_B_INTENT }),
      asRegistrar(SCHOOL),
    );
    const v2 = await controller.createVersion(
      draft({
        intent_id: COURSE_A2_INTENT,
        base_version: 1,
        load_units: { credits: 4 },
      }),
      asRegistrar(SCHOOL),
    );
    expect(v2.version).toBe(2);
    expect(state.versions.map((v) => [v.version, v.load_units])).toEqual([
      [1, LOAD],
      [2, { credits: 4 }],
    ]);
  });

  it('FR-020 refuses a create (base 0) over an existing key and a lagging base without writing', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    await controller.createVersion(
      draft({ intent_id: COURSE_B_INTENT }),
      asRegistrar(SCHOOL),
    );
    const create = await controller
      .createVersion(
        draft({ intent_id: COURSE_A2_INTENT, base_version: 0 }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(create).toBeInstanceOf(ConflictException);
    expect(codeOf(create)).toBe('STALE_COURSE_BASE');
    const lagging = await controller
      .createVersion(
        draft({ intent_id: COURSE_A2_INTENT, base_version: 5 }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(codeOf(lagging)).toBe('STALE_COURSE_BASE');
    expect(state.versions).toHaveLength(1);
  });

  it('FR-020 refuses a prerequisite cycle without writing', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    await controller.createVersion(
      draft({ intent_id: COURSE_B_INTENT, course_key: 'MTH101' }),
      asRegistrar(SCHOOL),
    );
    await controller.createVersion(
      draft({
        intent_id: COURSE_A_INTENT,
        course_key: 'MTH201',
        prerequisites: ['MTH101'],
      }),
      asRegistrar(SCHOOL),
    );
    const error = await controller
      .createVersion(
        draft({
          intent_id: COURSE_A2_INTENT,
          course_key: 'MTH101',
          base_version: 1,
          prerequisites: ['MTH201'],
        }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(codeOf(error)).toBe('COURSE_PREREQUISITE_CYCLE');
    expect(state.versions).toHaveLength(2);
  });

  it('FR-020 refuses a reference to a course owned by another school', async () => {
    const { state, controller, asRegistrar, asTenantWide, draft } =
      await setup();
    await controller.createVersion(
      draft({
        intent_id: COURSE_B_INTENT,
        organization_id: OTHER_SCHOOL,
        course_key: 'PHY101',
      }),
      asTenantWide(),
    );
    const error = await controller
      .createVersion(
        draft({
          intent_id: CROSS_LEAF_INTENT,
          course_key: 'MTH101',
          prerequisites: ['PHY101'],
        }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(codeOf(error)).toBe('COURSE_REFERENCE_CROSS_LEAF');
    expect(state.versions).toHaveLength(1);
  });

  it('FR-020 refuses a reference to a course that does not exist', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const error = await controller
      .createVersion(
        draft({ intent_id: CROSS_LEAF_INTENT, corequisites: ['ZZZ999'] }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(codeOf(error)).toBe('COURSE_REFERENCE_UNKNOWN');
    expect(state.versions).toHaveLength(0);
  });

  it('FR-020 replays the same intent and returns the same version', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const first = await controller.createVersion(
      draft({ intent_id: COURSE_B_INTENT }),
      asRegistrar(SCHOOL),
    );
    const replay = await controller.createVersion(
      draft({ intent_id: COURSE_B_INTENT }),
      asRegistrar(SCHOOL),
    );
    expect(replay).toEqual({ ...first, status: 'replayed' });
    expect(state.versions).toHaveLength(1);
  });

  it('FR-020 refuses reuse of an intent for a different course', async () => {
    const { controller, asRegistrar, draft } = await setup();
    await controller.createVersion(
      draft({ intent_id: COURSE_B_INTENT }),
      asRegistrar(SCHOOL),
    );
    const error = await controller
      .createVersion(
        draft({ intent_id: COURSE_B_INTENT, course_key: 'ENG101' }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect(codeOf(error)).toBe('INTENT_ID_REUSED');
  });

  it('FR-020 refuses load units with no kind or a negative value; none are inferred', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const empty = await controller
      .createVersion(
        draft({ intent_id: COURSE_B_INTENT, load_units: {} }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(codeOf(empty)).toBe('COURSE_LOAD_UNITS_INVALID');
    const negative = await controller
      .createVersion(
        draft({ intent_id: COURSE_A_INTENT, load_units: { credits: -1 } }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(codeOf(negative)).toBe('COURSE_LOAD_UNITS_INVALID');
    expect(state.versions).toHaveLength(0);
  });

  it('FR-020 refuses a school outside the actor scope before any write', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    const error = await controller
      .createVersion(
        draft({ intent_id: COURSE_B_INTENT, organization_id: OTHER_SCHOOL }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(codeOf(error)).toBe('COURSE_DRAFT_SCHOOL_SCOPE_REFUSED');
    expect(state.versions).toHaveLength(0);
  });

  it('FR-020 DTO rejects a malformed school id and a course key with spaces', () => {
    const body = plainToInstance(CreateCourseDraftVersionDto, {
      intent_id: COURSE_A_INTENT,
      organization_id: 'not-a-uuid',
      course_key: 'MTH 101',
      base_version: 0,
      load_units: LOAD,
    });
    const fields = validateSync(body).map((e) => e.property);
    expect(fields).toEqual(
      expect.arrayContaining(['organization_id', 'course_key']),
    );
  });
});
