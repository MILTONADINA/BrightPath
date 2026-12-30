import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PublishOfferingDto } from './dto/tertiary-offering-publication.dto';
import { TertiaryOfferingPublicationController } from './tertiary-offering-publication.controller';
import { UniversityOfferingPublicationService } from './university-offering-publication.service';
import {
  DenyAllTertiaryCapabilityGrants,
  TertiaryCapabilityGrants,
} from './university-capability-grants';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';
import {
  lecturerFact,
  providerFact,
} from './university-qualification-facts.spec-helper';

/*
 * FR-016 / US-88.8 / BP-BLUEPRINT-0510-001: offering publication through the real
 * controller route, DTO and service, with a granting and the production
 * deny-all capability source.
 */

const TENANT = 'tenant-1';
const ACTOR = 'coordinator-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const OFFERING = '11111111-1111-4111-8111-111111111111';
const SCHOOL_ID = '22222222-2222-4222-8222-222222222222';
const STAFF_A = '33333333-3333-4333-8333-333333333333';
const STAFF_B = '44444444-4444-4444-8444-444444444444';
const PUBLISH_INTENT = 'intent-offering-publish-01';
const SECOND_INTENT = 'intent-offering-publish-02';

const grantOfferingCreate = {
  has: (_c: unknown, capability: string) =>
    Promise.resolve(capability === 'TERTIARY_OFFERING_CREATE'),
};

function fixture(): Tables {
  return {
    organizations: [{ id: SCHOOL, tenant_id: TENANT }],
    course_offerings: [
      {
        id: OFFERING,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        max_enrollment: null,
        courses: { credit_hours: 3, theory_hours: 2, practical_hours: 1 },
      },
    ],
    tertiary_catalogue_publications: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        publication_version: 2,
        manifest: [{ kind: 'programme', id: 'BSC-CS' }],
      },
    ],
    tertiary_programme_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_key: 'BSC-CS',
        version: 3,
        academic_program_id: 'ap-BSC-CS',
      },
    ],
    tertiary_academic_period_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        period_key: '2026-S1',
        version: 1,
      },
    ],
    university_qualification_facts: [
      ...[
        {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          provider_code: 'on-campus',
          admitted_from: new Date('2020-01-01'),
          revoked_at: null,
        },
      ].map(providerFact),
      ...[
        {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          staff_id: STAFF_A,
          programme_key: 'BSC-CS',
          effective_from: new Date('2020-01-01'),
          effective_to: null,
        },
        {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          staff_id: STAFF_B,
          programme_key: 'BSC-CS',
          effective_from: new Date('2020-01-01'),
          effective_to: null,
        },
      ].map(lecturerFact),
    ],
    tertiary_workload_rule_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 1,
        max_courses: 2,
        max_credit_hundredths: 600,
        effective_from: new Date('2020-01-01'),
      },
    ],
    staff: [
      {
        id: STAFF_A,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        employment_status: 'active',
      },
      {
        id: STAFF_B,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        employment_status: 'terminated',
      },
    ],

    tertiary_offering_publications: [],
    tertiary_lecturer_assignments: [],
    audit_logs: [],
  };
}

async function setup(grants: unknown = grantOfferingCreate) {
  const tables = fixture();
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryOfferingPublicationController],
    providers: [
      UniversityOfferingPublicationService,
      { provide: PrismaService, useValue: buildTertiaryPrisma(tables) },
      { provide: TertiaryCapabilityGrants, useValue: grants },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryOfferingPublicationController);
  const asCoordinator = (school: string | null = SCHOOL) =>
    universityTestRequest(TENANT, ACTOR, 'program_coordinator', school);
  const body = (overrides: Record<string, unknown> = {}) =>
    ({
      intent_id: PUBLISH_INTENT,
      organization_id: SCHOOL,
      offering_id: OFFERING,
      catalogue_publication_version: 2,
      programme_key: 'BSC-CS',
      programme_version: 3,
      period_key: '2026-S1',
      period_version: 1,
      delivery_provider: 'on-campus',
      category: 'core',
      capacity: { physical: 60, instructional: 40, safety: 50 },
      lecturer_ids: [],
      ...overrides,
    }) as PublishOfferingDto;
  return { tables, controller, asCoordinator, body };
}

function codeOf(error: unknown): string | undefined {
  return (error as { getResponse: () => { code?: string } }).getResponse().code;
}

async function refusal(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return codeOf(error);
  }
  return undefined;
}

describe('FR-016 offering publication (BP-BLUEPRINT-0510-001)', () => {
  it('FR-016 a coordinator with the capability and no teaching assignment publishes; the effective capacity is the lowest bound', async () => {
    const { tables, controller, asCoordinator, body } = await setup();
    const result = await controller.publish(body(), asCoordinator());
    expect(result).toMatchObject({
      status: 'published',
      offering_id: OFFERING,
      effective_capacity: 40,
      lecturer_count: 0,
    });
    expect(tables.tertiary_offering_publications).toHaveLength(1);
    expect(tables.tertiary_offering_publications[0]).toMatchObject({
      programme_version: 3,
      period_version: 1,
      catalogue_publication_version: 2,
      physical_capacity: 60,
      instructional_capacity: 40,
      safety_capacity: 50,
      capacity_override: null,
    });
    expect(tables.course_offerings[0].max_enrollment).toBe(40);
    expect(tables.audit_logs).toEqual([
      expect.objectContaining({
        action: 'tertiary.offering.published',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-016 an approved override raises capacity only up to the physical and safety limits', async () => {
    const { controller, asCoordinator, body } = await setup();
    const result = await controller.publish(
      body({
        capacity: {
          physical: 60,
          instructional: 40,
          safety: 50,
          approved_override: 10,
        },
      }),
      asCoordinator(),
    );
    expect(result).toMatchObject({ effective_capacity: 50 });
  });

  it('FR-016 an override above safety capacity refuses and writes nothing', async () => {
    const { tables, controller, asCoordinator, body } = await setup();
    const code = await refusal(
      controller.publish(
        body({
          capacity: {
            physical: 60,
            instructional: 40,
            safety: 50,
            approved_override: 11,
          },
        }),
        asCoordinator(),
      ),
    );
    expect(code).toBe('OFFERING_OVERRIDE_EXCEEDS_SAFETY');
    expect(tables.tertiary_offering_publications).toHaveLength(0);
    expect(tables.audit_logs).toHaveLength(0);
    expect(tables.course_offerings[0].max_enrollment).toBeNull();
  });

  it('FR-016 production deny-all capability source refuses a department title alone', async () => {
    const { tables, controller, asCoordinator, body } = await setup(
      new DenyAllTertiaryCapabilityGrants(),
    );
    const code = await refusal(controller.publish(body(), asCoordinator()));
    expect(code).toBe('OFFERING_PUBLISH_AUTHORITY_REFUSED');
    expect(tables.tertiary_offering_publications).toHaveLength(0);
  });

  it('FR-016 a school outside the actor scope refuses', async () => {
    const { controller, asCoordinator, body } = await setup();
    const code = await refusal(
      controller.publish(body(), asCoordinator(OTHER_SCHOOL)),
    );
    expect(code).toBe('OFFERING_PUBLISH_SCHOOL_SCOPE_REFUSED');
  });

  it.each([
    [
      'catalogue',
      { catalogue_publication_version: 1 },
      'OFFERING_CATALOGUE_VERSION_STALE',
    ],
    [
      'programme not in manifest',
      { programme_key: 'BSC-OTHER' },
      'OFFERING_CATALOGUE_VERSION_STALE',
    ],
    ['programme', { programme_version: 2 }, 'OFFERING_PROGRAMME_VERSION_STALE'],
    ['period', { period_version: 2 }, 'OFFERING_PERIOD_VERSION_STALE'],
  ] as const)(
    'FR-016 a stale %s version refuses before publication',
    async (_n, overrides, code) => {
      const { tables, controller, asCoordinator, body } = await setup();
      expect(
        await refusal(controller.publish(body(overrides), asCoordinator())),
      ).toBe(code);
      expect(tables.tertiary_offering_publications).toHaveLength(0);
    },
  );

  it('FR-016 an unadmitted delivery provider refuses only this publication', async () => {
    const { tables, controller, asCoordinator, body } = await setup();
    const code = await refusal(
      controller.publish(
        body({ delivery_provider: 'unknown-vendor' }),
        asCoordinator(),
      ),
    );
    expect(code).toBe('OFFERING_PROVIDER_NOT_ADMITTED');
    expect(tables.tertiary_offering_publications).toHaveLength(0);
  });

  it('FR-016 a qualified lecturer is assigned with the offering credit and contact hours', async () => {
    const { tables, controller, asCoordinator, body } = await setup();
    const result = await controller.publish(
      body({ lecturer_ids: [STAFF_A] }),
      asCoordinator(),
    );
    expect(result).toMatchObject({ lecturer_count: 1 });
    expect(tables.tertiary_lecturer_assignments).toEqual([
      expect.objectContaining({
        staff_id: STAFF_A,
        credit_hundredths: 300,
        contact_hundredths: 300,
        rule_version: 1,
      }),
    ]);
  });

  it('FR-016 an unqualified lecturer refuses', async () => {
    const { tables, controller, asCoordinator, body } = await setup();
    tables.university_qualification_facts =
      tables.university_qualification_facts.filter(
        (row) => row.family !== 'lecturer_qualification',
      );
    const code = await refusal(
      controller.publish(body({ lecturer_ids: [STAFF_A] }), asCoordinator()),
    );
    expect(code).toBe('OFFERING_LECTURER_NOT_QUALIFIED');
  });

  it('FR-016 a stale lecturer assignment (staff no longer active) refuses', async () => {
    const { controller, asCoordinator, body } = await setup();
    const code = await refusal(
      controller.publish(body({ lecturer_ids: [STAFF_B] }), asCoordinator()),
    );
    expect(code).toBe('OFFERING_LECTURER_ASSIGNMENT_STALE');
  });

  it('FR-016 a lecturer at the workload limit refuses; an unconfigured rule refuses with its own code', async () => {
    const full = await setup();
    full.tables.tertiary_lecturer_assignments.push(
      ...[1, 2].map((n) => ({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        staff_id: STAFF_A,
        offering_id: `other-${n}`,
        credit_hundredths: 100,
        contact_hundredths: 100,
        ended_at: null,
      })),
    );
    expect(
      await refusal(
        full.controller.publish(
          full.body({ lecturer_ids: [STAFF_A] }),
          full.asCoordinator(),
        ),
      ),
    ).toBe('OFFERING_LECTURER_WORKLOAD_EXCEEDED');
    const none = await setup();
    none.tables.tertiary_workload_rule_versions.length = 0;
    expect(
      await refusal(
        none.controller.publish(
          none.body({ lecturer_ids: [STAFF_A] }),
          none.asCoordinator(),
        ),
      ),
    ).toBe('WORKLOAD_RULE_UNCONFIGURED');
  });

  it('FR-016 replays the same intent, refuses a reused intent and a second publication', async () => {
    const { tables, controller, asCoordinator, body } = await setup();
    await controller.publish(body(), asCoordinator());
    const again = await controller.publish(body(), asCoordinator());
    expect(again).toMatchObject({ status: 'replayed' });
    expect(tables.tertiary_offering_publications).toHaveLength(1);
    expect(
      await refusal(
        controller.publish(
          body({ offering_id: '55555555-5555-4555-8555-555555555555' }),
          asCoordinator(),
        ),
      ),
    ).toBe('INTENT_ID_REUSED');
    expect(
      await refusal(
        controller.publish(body({ intent_id: SECOND_INTENT }), asCoordinator()),
      ),
    ).toBe('OFFERING_ALREADY_PUBLISHED');
  });

  it('FR-016 an offering of another school is not found', async () => {
    const { tables, controller, asCoordinator, body } = await setup();
    tables.course_offerings[0].organization_id = OTHER_SCHOOL;
    expect(await refusal(controller.publish(body(), asCoordinator()))).toBe(
      'OFFERING_NOT_FOUND',
    );
  });

  it('FR-016 keeps an optional meeting slot for the advisory conflict preview and refuses a half or inverted slot', async () => {
    const { tables, controller, asCoordinator, body } = await setup();
    await controller.publish(
      body({
        slot_starts_at: '2026-11-10T08:00:00.000Z',
        slot_ends_at: '2026-11-10T10:00:00.000Z',
      }),
      asCoordinator(),
    );
    expect(tables.tertiary_offering_publications[0]).toMatchObject({
      slot_starts_at: new Date('2026-11-10T08:00:00.000Z'),
      slot_ends_at: new Date('2026-11-10T10:00:00.000Z'),
    });
    const half = await setup();
    expect(
      await refusal(
        half.controller.publish(
          half.body({ slot_starts_at: '2026-11-10T08:00:00.000Z' }),
          half.asCoordinator(),
        ),
      ),
    ).toBe('OFFERING_SLOT_INVALID');
    const inverted = await setup();
    expect(
      await refusal(
        inverted.controller.publish(
          inverted.body({
            slot_starts_at: '2026-11-10T10:00:00.000Z',
            slot_ends_at: '2026-11-10T08:00:00.000Z',
          }),
          inverted.asCoordinator(),
        ),
      ),
    ).toBe('OFFERING_SLOT_INVALID');
    expect(inverted.tables.tertiary_offering_publications).toHaveLength(0);
  });

  it('FR-016 DTO validation rejects missing versions and a malformed capacity', () => {
    const bad = plainToInstance(PublishOfferingDto, {
      intent_id: '',
      organization_id: 'not-a-uuid',
      offering_id: OFFERING,
      capacity: { physical: -1, instructional: 1.5, safety: 1 },
      lecturer_ids: [STAFF_A, STAFF_A],
    });
    const props = validateSync(bad, { whitelist: true }).map((e) => e.property);
    expect(props).toEqual(
      expect.arrayContaining([
        'intent_id',
        'organization_id',
        'catalogue_publication_version',
        'programme_key',
        'capacity',
        'lecturer_ids',
      ]),
    );
    const good = plainToInstance(PublishOfferingDto, {
      intent_id: PUBLISH_INTENT,
      organization_id: SCHOOL_ID,
      offering_id: OFFERING,
      catalogue_publication_version: 1,
      programme_key: 'BSC-CS',
      programme_version: 1,
      period_key: '2026-S1',
      period_version: 1,
      delivery_provider: 'on-campus',
      category: 'core',
      capacity: { physical: 10, instructional: 10, safety: 10 },
      lecturer_ids: [STAFF_A],
    });
    expect(validateSync(good)).toHaveLength(0);
  });
});
