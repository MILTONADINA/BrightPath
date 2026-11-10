import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  DiscardRegistrationDraftDto,
  SaveRegistrationDraftDto,
} from './dto/tertiary-registration-draft.dto';
import { TertiaryRegistrationDraftController } from './tertiary-registration-draft.controller';
import { UniversityRegistrationDraftService } from './university-registration-draft.service';
import { UniversityRegistrationDraftDiscardService } from './university-registration-draft-discard.service';
import { UniversityRegistrationDraftReadService } from './university-registration-draft-read.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import {
  DenyAllTertiaryCapabilityGrants,
  TertiaryCapabilityGrants,
} from './university-capability-grants';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-023 / US-88.10 / BP-TERTIARY-REGISTRATION-DRAFT-001: the advisory server
 * draft through the real controller route and services.
 */

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '99999999-9999-4999-8999-999999999999';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const OTHER_LEARNER = '44444444-4444-4444-8444-444444444444';
const OFF_A = '00000001-0000-4000-8000-000000000000';
const OFF_B = '00000002-0000-4000-8000-000000000000';
const OFF_C = '00000003-0000-4000-8000-000000000000';
const SECTION_A = '55555555-5555-4555-8555-555555555555';
const SECTION_OF_C = '66666666-6666-4666-8666-666666666666';
const draftIntent = (n: number) => `intent-draft-${n}`;

const grantsOf = (...caps: string[]) => ({
  has: (_c: unknown, capability: string) =>
    Promise.resolve(caps.includes(capability)),
});
const DELEGATE = ['TERTIARY_DRAFT_DELEGATE'];

const course = { credit_hours: 3, theory_hours: 2, practical_hours: 1 };
const pub = (offering: string, slot?: [string, string]) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  offering_id: offering,
  programme_key: 'BSC-CS',
  period_key: '2026-S1',
  slot_starts_at: slot ? new Date(slot[0]) : null,
  slot_ends_at: slot ? new Date(slot[1]) : null,
});

function fixture(mode: string): Tables {
  return {
    students: [
      {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        profile_id: 'learner-user',
        deleted_at: null,
      },
      {
        id: OTHER_LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        profile_id: 'other-user',
        deleted_at: null,
      },
    ],
    programs: [
      {
        id: 'prog-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        program_code: 'BSC-CS',
      },
    ],
    student_program_enrollments: [
      {
        id: 'enr-1',
        tenant_id: TENANT,
        student_id: LEARNER,
        program_id: 'prog-1',
        status: 'active',
      },
    ],
    tertiary_section_policies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_key: 'BSC-CS',
        version: 1,
        mode,
        effective_from: new Date('2020-01-01'),
      },
    ],
    tertiary_offering_publications: [
      pub(OFF_A, ['2026-11-10T08:00:00.000Z', '2026-11-10T10:00:00.000Z']),
      pub(OFF_B, ['2026-11-10T09:00:00.000Z', '2026-11-10T11:00:00.000Z']),
      pub(OFF_C),
    ],
    course_offerings: [OFF_A, OFF_B, OFF_C].map((id) => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      courses: course,
    })),
    tertiary_offering_sections: [
      {
        id: SECTION_A,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFF_A,
        section_label: 'A',
      },
      {
        id: SECTION_OF_C,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFF_C,
        section_label: 'A',
      },
    ],
    tertiary_registration_drafts: [],
    tertiary_course_reservations: [],
    audit_logs: [],
  };
}

async function setup(
  mode = 'learner_choice',
  grants: unknown = grantsOf(...DELEGATE),
) {
  const tables = fixture(mode);
  const prisma = buildTertiaryPrisma(tables);
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryRegistrationDraftController],
    providers: [
      UniversityRegistrationDraftService,
      UniversityRegistrationDraftDiscardService,
      UniversityRegistrationDraftReadService,
      { provide: PrismaService, useValue: prisma },
      { provide: TertiaryCapabilityGrants, useValue: grants },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryRegistrationDraftController);
  const service = moduleRef.get(UniversityRegistrationDraftService);
  const asRegistrar = (school: string | null = SCHOOL) =>
    universityTestRequest(TENANT, 'registrar-1', 'registrar', school);
  const asLearner = (userId = 'learner-user') =>
    universityAuthorizationContext(
      universityTestRequest(TENANT, userId, 'student', SCHOOL),
    );
  const save = (n: number, over: Record<string, unknown> = {}) =>
    ({
      intent_id: draftIntent(n),
      organization_id: SCHOOL,
      student_id: LEARNER,
      programme_key: 'BSC-CS',
      period_key: '2026-S1',
      choice_mode: 'learner_choice',
      base_version: 0,
      selections: [
        { offering_id: OFF_A, section_id: SECTION_A },
        { offering_id: OFF_B },
      ],
      ...over,
    }) as SaveRegistrationDraftDto;
  const scope = {
    organization_id: SCHOOL,
    student_id: LEARNER,
    programme_key: 'BSC-CS',
    period_key: '2026-S1',
  };
  return {
    tables,
    prisma,
    controller,
    service,
    asRegistrar,
    asLearner,
    save,
    scope,
  };
}

async function refusal(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse: () => { code?: string } }).getResponse()
      .code;
  }
  return undefined;
}

describe('FR-023 server registration draft (BP-TERTIARY-REGISTRATION-DRAFT-001)', () => {
  it('FR-023 creates one draft, shows exact load and conflicts, and reserves nothing', async () => {
    const { tables, controller, asRegistrar, save } = await setup();
    const view = await controller.save(save(1), asRegistrar());
    expect(view).toMatchObject({
      status: 'saved',
      reserves_capacity: false,
      advisory_conflicts: [[OFF_A, OFF_B]],
      timetable_unknown: [],
      load: {
        course_count: 2,
        credit_hundredths: 600,
        contact_hundredths: 600,
      },
      draft: { version: 1, choice_mode: 'learner_choice', discarded: false },
    });
    expect(view.draft?.selections).toEqual([
      { offering_id: OFF_A, section_id: SECTION_A },
      { offering_id: OFF_B, section_id: null },
    ]);
    expect(tables.tertiary_registration_drafts).toHaveLength(1);
    expect(tables.tertiary_course_reservations).toHaveLength(0);
    expect(tables.audit_logs).toHaveLength(0);
    expect(
      tables.tertiary_offering_sections.every(
        (s) => s.allocated_count === undefined,
      ),
    ).toBe(true);
  });

  it('FR-023 an offering with no published slot is reported unknown, never assumed free', async () => {
    const { controller, asRegistrar, save } = await setup();
    const view = await controller.save(
      save(1, { selections: [{ offering_id: OFF_A }, { offering_id: OFF_C }] }),
      asRegistrar(),
    );
    expect(view.advisory_conflicts).toEqual([]);
    expect(view.timetable_unknown).toEqual([OFF_C]);
  });

  it('FR-023 a lost response retry replays the same draft; replacing bumps the version and keeps one draft', async () => {
    const { tables, controller, asRegistrar, save, scope } = await setup();
    await controller.save(save(1), asRegistrar());
    const retry = await controller.save(save(1), asRegistrar());
    expect(retry).toMatchObject({ status: 'replayed', draft: { version: 1 } });
    const replaced = await controller.save(
      save(2, { base_version: 1, selections: [{ offering_id: OFF_A }] }),
      asRegistrar(),
    );
    expect(replaced).toMatchObject({
      status: 'saved',
      draft: { version: 2 },
      load: { course_count: 1 },
    });
    expect(tables.tertiary_registration_drafts).toHaveLength(1);
    expect(await controller.read(scope, asRegistrar())).toMatchObject({
      draft: { version: 2 },
    });
  });

  it('FR-023 a stale base and a concurrent replacement refuse without losing the prior draft', async () => {
    const { tables, prisma, controller, asRegistrar, save } = await setup();
    await controller.save(save(1), asRegistrar());
    expect(
      await refusal(
        controller.save(save(2, { base_version: 0 }), asRegistrar()),
      ),
    ).toBe('DRAFT_STALE_BASE');
    expect(tables.tertiary_registration_drafts[0]).toMatchObject({
      version: 1,
      last_intent_id: draftIntent(1),
    });
    const real = prisma.tertiary_registration_drafts.updateMany;
    prisma.tertiary_registration_drafts.updateMany = () => ({ count: 0 });
    expect(
      await refusal(
        controller.save(save(3, { base_version: 1 }), asRegistrar()),
      ),
    ).toBe('DRAFT_CHANGED_CONCURRENTLY');
    prisma.tertiary_registration_drafts.updateMany = real;
    expect(tables.tertiary_registration_drafts[0]).toMatchObject({
      version: 1,
      last_intent_id: draftIntent(1),
    });
    expect(tables.tertiary_registration_drafts[0].selections).toHaveLength(2);
  });

  it('FR-023 discards the draft, replays a lost discard, refuses a stale discard and allows a new draft afterwards', async () => {
    const { tables, controller, asRegistrar, save, scope } = await setup();
    await controller.save(save(1), asRegistrar());
    const discard = (n: number, base: number) =>
      ({
        ...scope,
        intent_id: draftIntent(n),
        base_version: base,
      }) as DiscardRegistrationDraftDto;
    const gone = await controller.discard(discard(2, 1), asRegistrar());
    expect(gone).toMatchObject({
      status: 'discarded',
      draft: { version: 2, discarded: true, selections: [] },
      load: { course_count: 0 },
    });
    expect(
      await controller.discard(discard(2, 1), asRegistrar()),
    ).toMatchObject({ status: 'replayed' });
    expect(
      await refusal(controller.discard(discard(3, 1), asRegistrar())),
    ).toBe('DRAFT_STALE_BASE');
    expect(tables.tertiary_registration_drafts).toHaveLength(1);
    const again = await controller.save(
      save(4, { base_version: 2 }),
      asRegistrar(),
    );
    expect(again).toMatchObject({ draft: { version: 3, discarded: false } });
  });

  it('FR-023 discard of a missing draft refuses and an unsaved scope reads as none', async () => {
    const { controller, asRegistrar, scope } = await setup();
    expect(
      await refusal(
        controller.discard(
          { ...scope, intent_id: draftIntent(1), base_version: 1 },
          asRegistrar(),
        ),
      ),
    ).toBe('DRAFT_NOT_FOUND');
    expect(await controller.read(scope, asRegistrar())).toMatchObject({
      status: 'none',
      draft: null,
    });
  });

  it('FR-023 a learner drafts for themself; another learner, wrong school and an undelegated caller refuse', async () => {
    const { service, controller, asLearner, asRegistrar, save } = await setup();
    expect(await service.save(asLearner(), save(1))).toMatchObject({
      status: 'saved',
    });
    expect(
      await refusal(
        service.save(asLearner('other-user'), save(2, { base_version: 1 })),
      ),
    ).toBe('LEARNER_ACCESS_WRONG_LEARNER');
    expect(
      await refusal(
        controller.save(
          save(3, { organization_id: OTHER_SCHOOL }),
          asRegistrar(),
        ),
      ),
    ).toBe('LEARNER_ACCESS_SCHOOL_SCOPE_REFUSED');
    const denied = await setup(
      'learner_choice',
      new DenyAllTertiaryCapabilityGrants(),
    );
    expect(
      await refusal(
        denied.controller.save(denied.save(1), denied.asRegistrar()),
      ),
    ).toBe('DRAFT_DELEGATE_AUTHORITY_REFUSED');
    expect(denied.tables.tertiary_registration_drafts).toHaveLength(0);
  });

  it('FR-023 a forbidden choice mode, an unconfigured policy and revoked membership refuse', async () => {
    const forbidden = await setup('administrator_placement');
    expect(
      await refusal(
        forbidden.controller.save(forbidden.save(1), forbidden.asRegistrar()),
      ),
    ).toBe('DRAFT_CHOICE_MODE_FORBIDDEN');
    const none = await setup();
    none.tables.tertiary_section_policies.length = 0;
    expect(
      await refusal(none.controller.save(none.save(1), none.asRegistrar())),
    ).toBe('DRAFT_POLICY_UNCONFIGURED');
    const revoked = await setup();
    revoked.tables.student_program_enrollments[0].status = 'withdrawn';
    expect(
      await refusal(
        revoked.controller.save(revoked.save(1), revoked.asRegistrar()),
      ),
    ).toBe('DRAFT_MEMBERSHIP_REVOKED');
    expect(forbidden.tables.tertiary_registration_drafts).toHaveLength(0);
  });

  it('FR-023 an unpublished offering, a foreign section and a reused intent refuse', async () => {
    const { tables, controller, asRegistrar, save } = await setup();
    expect(
      await refusal(
        controller.save(
          save(1, {
            selections: [
              { offering_id: '77777777-7777-4777-8777-777777777777' },
            ],
          }),
          asRegistrar(),
        ),
      ),
    ).toBe('DRAFT_OFFERING_NOT_AVAILABLE');
    expect(
      await refusal(
        controller.save(
          save(1, {
            selections: [{ offering_id: OFF_A, section_id: SECTION_OF_C }],
          }),
          asRegistrar(),
        ),
      ),
    ).toBe('DRAFT_SECTION_INVALID');
    expect(
      await refusal(
        controller.save(
          save(1, {
            selections: [{ offering_id: OFF_A }, { offering_id: OFF_A }],
          }),
          asRegistrar(),
        ),
      ),
    ).toBe('DRAFT_OFFERING_NOT_AVAILABLE');
    expect(tables.tertiary_registration_drafts).toHaveLength(0);
    tables.student_program_enrollments.push({
      id: 'enr-2',
      tenant_id: TENANT,
      student_id: OTHER_LEARNER,
      program_id: 'prog-1',
      status: 'active',
    });
    await controller.save(save(1), asRegistrar());
    expect(
      await refusal(
        controller.save(save(1, { student_id: OTHER_LEARNER }), asRegistrar()),
      ),
    ).toBe('INTENT_ID_REUSED');
  });

  it('FR-023 DTO validation rejects an unknown choice mode, a negative base and more than 20 selections', () => {
    const bad = plainToInstance(SaveRegistrationDraftDto, {
      intent_id: '',
      organization_id: 'x',
      student_id: LEARNER,
      programme_key: 'BSC-CS',
      period_key: '2026-S1',
      choice_mode: 'random',
      base_version: -1,
      selections: Array.from({ length: 21 }, () => ({ offering_id: OFF_A })),
    });
    expect(validateSync(bad).map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'intent_id',
        'organization_id',
        'choice_mode',
        'base_version',
        'selections',
      ]),
    );
    const discard = plainToInstance(DiscardRegistrationDraftDto, {
      intent_id: 'i',
      base_version: 0,
    });
    expect(validateSync(discard).map((e) => e.property)).toEqual(
      expect.arrayContaining(['organization_id', 'base_version']),
    );
  });
});
