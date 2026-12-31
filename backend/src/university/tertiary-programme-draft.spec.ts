import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import request from 'supertest';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { refusalOf } from '../institution-rules/academic-programme.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CreateProgrammeDraftVersionDto } from './dto/tertiary-programme-draft.dto';
import { TertiaryProgrammeDraftController } from './tertiary-programme-draft.controller';
import { UniversityProgrammeDraftService } from './university-programme-draft.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import {
  ACTOR,
  CLOSED_PROGRAMME,
  FOREIGN_PROGRAMME,
  FUTURE_PROGRAMME,
  OTHER_SCHOOL,
  OTHER_SCHOOL_PROGRAMME,
  PROGRAMME,
  SCHOOL,
  SECOND_PROGRAMME,
  TENANT,
  UNKNOWN_PROGRAMME,
  UNPUBLISHED_PROGRAMME,
  buildWriterPrisma,
  emptyState,
  programmeTables,
  type State,
} from './tertiary-programme-draft.spec-helper';

/*
 * FR-019 / BP-TERTIARY-PROGRAMME-VERSION-001: immutable same-leaf programme draft
 * versions through the real controller route, DTO and service. The in-memory
 * Prisma double rolls every write back when the transaction throws, so each
 * refusal is checked for zero writes.
 */

const PROG_V1_INTENT = 'intent-programme-v1-01';
const PROG_V2_INTENT = 'intent-programme-v2-01';
const PROG_OTHER_INTENT = 'intent-programme-other-01';
const PROG_CROSS_INTENT = 'intent-programme-cross-01';
const PROG_UNKNOWN_INTENT = 'intent-programme-unknown-01';
const PROG_NOPROV_INTENT = 'intent-programme-noprov-01';
const PROG_INTERVAL_INTENT = 'intent-programme-interval-01';
const PROG_SCOPE_INTENT = 'intent-programme-scope-01';

async function setup() {
  const state: State = emptyState();
  const programmes = await programmeTables();
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryProgrammeDraftController],
    providers: [
      UniversityProgrammeDraftService,
      {
        provide: PrismaService,
        useValue: await buildWriterPrisma(state, programmes),
      },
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
      programme_key: 'BSC-CS',
      academic_program_id: PROGRAMME,
      base_version: 0,
      components: ['MTH101', 'PHY201'],
      rule_provenance: ['rule-catalogue-2027-01'],
      effective_from: '2027-01-01',
      effective_to: '2027-12-31',
      ...overrides,
    }) as CreateProgrammeDraftVersionDto;
  return {
    state,
    programmes,
    moduleRef,
    controller,
    asRegistrar,
    asTenantWide,
    draft,
  };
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
          academic_program_id: OTHER_SCHOOL_PROGRAMME,
          components: ['CHM301'],
        }),
        asRegistrar(SCHOOL),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(codeOf(error)).toBe('PROGRAMME_DRAFT_SCHOOL_SCOPE_REFUSED');
    expect(state.programmes).toHaveLength(0);
  });

  it('FR-019 refuses a replay from a caller outside the school scope, naming no stored version', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    await controller.createVersion(draft({}), asRegistrar(SCHOOL));
    const error = await controller
      .createVersion(draft({}), asRegistrar(OTHER_SCHOOL))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(codeOf(error)).toBe('PROGRAMME_DRAFT_SCHOOL_SCOPE_REFUSED');
    expect(state.programmes).toHaveLength(1);
  });

  it('FR-019 accepts a tenant-wide administrator in any school of the tenant', async () => {
    const { controller, asTenantWide, draft } = await setup();
    const result = await controller.createVersion(
      draft({
        intent_id: PROG_OTHER_INTENT,
        organization_id: OTHER_SCHOOL,
        academic_program_id: OTHER_SCHOOL_PROGRAMME,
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
      expect.arrayContaining(['programme_key', 'effective_from']),
    );
  });
});

/*
 * STRUCT-PROG-004: a new tertiary programme version names its academic-programmes
 * record, checked by the real lookup (audit item J084).
 */
describe('STRUCT-PROG-004 the programme version writer names its programme record', () => {
  async function httpApp() {
    const context = await setup();
    const app = context.moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    const actor = universityTestRequest(TENANT, ACTOR, 'registrar', SCHOOL);
    app.use((req: object, _res: unknown, next: () => void) => {
      Object.assign(req, actor);
      next();
    });
    await app.init();
    const post = (body: object) =>
      request(app.getHttpServer())
        .post('/tertiary/programme-drafts/versions')
        .send(body);
    return { ...context, app, post };
  }

  it.each([
    ['without academic_program_id', undefined],
    ['with a value that is not a UUID', 'BSC-CS'],
  ])('AC1 refuses a draft %s and writes nothing', async (_name, value) => {
    const { app, post, state, draft } = await httpApp();
    const response = await post(draft({ academic_program_id: value }));
    await app.close();
    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body)).toContain(
      '"path":"academic_program_id","code":"VALIDATION.FIELD_INVALID","constraint":"isUuid"',
    );
    expect(state.programmes).toHaveLength(0);
    expect(state.audit).toHaveLength(0);
  });

  it('AC1 accepts the same draft when it names a programme UUID', async () => {
    const { app, post, state, draft } = await httpApp();
    const response = await post(draft({}));
    await app.close();
    expect(response.status).toBe(200);
    expect(state.programmes).toHaveLength(1);
  });

  it.each([
    [
      'an unknown programme',
      UNKNOWN_PROGRAMME,
      '404 ACADEMIC_PROGRAMME_NOT_FOUND',
    ],
    [
      'a programme of another school',
      OTHER_SCHOOL_PROGRAMME,
      '404 ACADEMIC_PROGRAMME_NOT_FOUND',
    ],
    [
      'a programme of another tenant',
      FOREIGN_PROGRAMME,
      '404 ACADEMIC_PROGRAMME_NOT_FOUND',
    ],
    [
      'a programme never published',
      UNPUBLISHED_PROGRAMME,
      '422 ACADEMIC_PROGRAMME_NOT_PUBLISHED',
    ],
    [
      'a programme not yet in force',
      FUTURE_PROGRAMME,
      '422 ACADEMIC_PROGRAMME_NOT_PUBLISHED',
    ],
    [
      'a programme not offered',
      CLOSED_PROGRAMME,
      '422 ACADEMIC_PROGRAMME_NOT_OFFERED',
    ],
  ])(
    'AC2 refuses %s, writing nothing and auditing no success',
    async (_name, programmeId, refusal) => {
      const { state, controller, asRegistrar, draft } = await setup();
      const work = controller.createVersion(
        draft({ academic_program_id: programmeId }),
        asRegistrar(SCHOOL),
      );
      expect(await refusalOf(work)).toBe(refusal);
      expect(state.programmes).toHaveLength(0);
      expect(state.audit).toHaveLength(0);
    },
  );

  it('AC2 publishes the lookup refusals on the route', () => {
    const handler = Object.getOwnPropertyDescriptor(
      TertiaryProgrammeDraftController.prototype,
      'createVersion',
    );
    const published: unknown = Reflect.getMetadata(
      'swagger/apiResponse',
      handler?.value,
    );
    expect(published).toMatchObject({
      404: { description: expect.stringContaining('programme') },
      422: {
        description: expect.stringContaining('not published or not offered'),
      },
    });
  });

  it('AC3 writes the programme record on the version row and in the audit', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    await controller.createVersion(draft({}), asRegistrar(SCHOOL));
    expect(state.programmes[0]).toMatchObject({
      academic_program_id: PROGRAMME,
    });
    expect(state.audit[0]).toMatchObject({
      changes: { academic_program_id: PROGRAMME },
    });
  });

  it('AC4 replays the same intent and programme, also after the programme stops being offered', async () => {
    const { state, programmes, controller, asRegistrar, draft } = await setup();
    await controller.createVersion(draft({}), asRegistrar(SCHOOL));
    for (const row of programmes.data.academic_programme_drafts) {
      row.is_offered = false;
    }
    const replay = await controller.createVersion(
      draft({}),
      asRegistrar(SCHOOL),
    );
    expect(replay).toMatchObject({ status: 'replayed', version: 1 });
    // The same id written in capitals is the same record.
    const upper = await controller.createVersion(
      draft({ academic_program_id: PROGRAMME.toUpperCase() }),
      asRegistrar(SCHOOL),
    );
    expect(upper).toMatchObject({ status: 'replayed', version: 1 });
    expect(state.programmes).toHaveLength(1);
    expect(state.audit).toHaveLength(1);
  });

  it('AC4 refuses another programme under the same intent', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    await controller.createVersion(draft({}), asRegistrar(SCHOOL));
    const reused = controller.createVersion(
      draft({ academic_program_id: SECOND_PROGRAMME }),
      asRegistrar(SCHOOL),
    );
    expect(await refusalOf(reused)).toBe('409 INTENT_ID_REUSED');
    expect(state.programmes).toHaveLength(1);
  });

  it('AC4 replays an earlier row that names no record, even if the programme is not offered', async () => {
    const { state, controller, asRegistrar, draft } = await setup();
    state.programmes.push({
      id: 'earlier',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      programme_key: 'BSC-CS',
      academic_program_id: null,
      version: 1,
      intent_id: PROG_V1_INTENT,
    });
    const replay = await controller.createVersion(
      draft({ academic_program_id: CLOSED_PROGRAMME }),
      asRegistrar(SCHOOL),
    );
    expect(replay).toMatchObject({ status: 'replayed', version: 1 });
    expect(state.programmes).toHaveLength(1);
    expect(state.audit).toHaveLength(0);
  });
});
