import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AllocateSectionDto } from './dto/tertiary-section-allocation.dto';
import { TertiarySectionAllocationController } from './tertiary-section-allocation.controller';
import { UniversitySectionAllocationService } from './university-section-allocation.service';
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
 * FR-018 / US-88.8 / BP-BLUEPRINT-0512-001: section allocation under an
 * explicit versioned policy, through the real controller route and service.
 */

const TENANT = 'tenant-1';
const ACTOR = 'allocator-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '99999999-9999-4999-8999-999999999999';
const OFFERING = '11111111-1111-4111-8111-111111111111';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const LEARNER_TWO = '44444444-4444-4444-8444-444444444444';
const SECTION_A = '55555555-5555-4555-8555-555555555555';
const SECTION_B = '66666666-6666-4666-8666-666666666666';
const PLACE_INTENT = 'intent-section-place-01';
const SECOND_INTENT = 'intent-section-place-02';

const grantsOf = (...caps: string[]) => ({
  has: (_c: unknown, capability: string) =>
    Promise.resolve(caps.includes(capability)),
});
const PLACE = ['TERTIARY_SECTION_PLACE'];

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
        id: LEARNER_TWO,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        profile_id: 'other-user',
        deleted_at: null,
      },
    ],
    tertiary_offering_publications: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFFERING,
        programme_key: 'BSC-CS',
      },
    ],
    tertiary_section_policies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_key: 'BSC-CS',
        version: 2,
        mode,
        effective_from: new Date('2020-01-01'),
      },
    ],
    tertiary_offering_sections: [
      {
        id: SECTION_A,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFFERING,
        section_label: 'A',
        capacity: 1,
        allocated_count: 0,
      },
      {
        id: SECTION_B,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFFERING,
        section_label: 'B',
        capacity: 5,
        allocated_count: 0,
      },
    ],
    tertiary_section_allocations: [],
    audit_logs: [],
  };
}

async function setup(mode: string, grants: unknown = grantsOf(...PLACE)) {
  const tables = fixture(mode);
  const prisma = buildTertiaryPrisma(tables);
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiarySectionAllocationController],
    providers: [
      UniversitySectionAllocationService,
      { provide: PrismaService, useValue: prisma },
      { provide: TertiaryCapabilityGrants, useValue: grants },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiarySectionAllocationController);
  const service = moduleRef.get(UniversitySectionAllocationService);
  const asAllocator = (school: string | null = SCHOOL) =>
    universityTestRequest(TENANT, ACTOR, 'registrar', school);
  const body = (overrides: Record<string, unknown> = {}) =>
    ({
      intent_id: PLACE_INTENT,
      organization_id: SCHOOL,
      offering_id: OFFERING,
      student_id: LEARNER,
      section_id: SECTION_B,
      policy_version: 2,
      ...overrides,
    }) as AllocateSectionDto;
  const asLearner = (userId = 'learner-user') =>
    universityAuthorizationContext(
      universityTestRequest(TENANT, userId, 'student', SCHOOL),
    );
  return { tables, prisma, controller, service, asAllocator, asLearner, body };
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

describe('FR-018 section allocation (BP-BLUEPRINT-0512-001)', () => {
  it('FR-018 under administrator placement only the authorised allocator places, with the versioned result', async () => {
    const { tables, prisma, controller, asAllocator, body } = await setup(
      'administrator_placement',
    );
    const result = await controller.allocate(body(), asAllocator());
    expect(result).toMatchObject({
      status: 'allocated',
      section_id: SECTION_B,
      student_id: LEARNER,
      policy_version: 2,
    });
    expect(tables.tertiary_offering_sections[1].allocated_count).toBe(1);
    expect(tables.tertiary_section_allocations[0]).toMatchObject({
      placed_by: 'allocator',
      policy_version: 2,
    });
    expect(tables.audit_logs).toEqual([
      expect.objectContaining({
        action: 'tertiary.section.allocated',
        school_id: SCHOOL,
      }),
    ]);
    expect(new Set(prisma.isolationLevels)).toEqual(new Set(['Serializable']));
  });

  it('FR-018 the production deny-all capability source refuses the allocator', async () => {
    const { tables, controller, asAllocator, body } = await setup(
      'administrator_placement',
      new DenyAllTertiaryCapabilityGrants(),
    );
    expect(await refusal(controller.allocate(body(), asAllocator()))).toBe(
      'SECTION_PLACE_AUTHORITY_REFUSED',
    );
    expect(tables.tertiary_section_allocations).toHaveLength(0);
  });

  it('FR-018 learner choice requested under administrator placement is denied and nothing is allocated', async () => {
    const { tables, service, asLearner, body } = await setup(
      'administrator_placement',
    );
    expect(await refusal(service.allocate(asLearner(), body()))).toBe(
      'SECTION_LEARNER_CHOICE_DENIED',
    );
    expect(tables.tertiary_section_allocations).toHaveLength(0);
    expect(tables.tertiary_offering_sections[1].allocated_count).toBe(0);
  });

  it('FR-018 under learner choice the learner places self; a response-loss retry does not allocate twice', async () => {
    const { tables, service, asLearner, body } = await setup('learner_choice');
    const first = await service.allocate(asLearner(), body());
    expect(first).toMatchObject({
      status: 'allocated',
      policy_version: 2,
    });
    const retry = await service.allocate(asLearner(), body());
    expect(retry).toMatchObject({
      status: 'replayed',
      allocation_id: first.allocation_id,
    });
    const differentIntent = await service.allocate(
      asLearner(),
      body({ intent_id: SECOND_INTENT, section_id: SECTION_A }),
    );
    expect(differentIntent).toMatchObject({
      status: 'replayed',
      section_id: SECTION_B,
    });
    expect(tables.tertiary_section_allocations).toHaveLength(1);
    expect(tables.tertiary_offering_sections[1].allocated_count).toBe(1);
    expect(tables.tertiary_section_allocations[0]).toMatchObject({
      placed_by: 'learner',
    });
  });

  it('FR-018 a learner may place only themself', async () => {
    const { tables, service, asLearner, body } = await setup('learner_choice');
    expect(
      await refusal(service.allocate(asLearner('other-user'), body())),
    ).toBe('SECTION_WRONG_LEARNER');
    expect(tables.tertiary_section_allocations).toHaveLength(0);
  });

  it('FR-018 an allocator cannot place under a learner-choice policy', async () => {
    const { controller, asAllocator, body } = await setup('learner_choice');
    expect(await refusal(controller.allocate(body(), asAllocator()))).toBe(
      'SECTION_WRONG_AUTHORITY',
    );
  });

  it('FR-018 a changed policy version before commit is a typed conflict', async () => {
    const { tables, controller, asAllocator, body } = await setup(
      'administrator_placement',
    );
    expect(
      await refusal(
        controller.allocate(body({ policy_version: 1 }), asAllocator()),
      ),
    ).toBe('SECTION_POLICY_CHANGED');
    expect(tables.tertiary_section_allocations).toHaveLength(0);
  });

  it('FR-018 a full section is a typed conflict and a compare-and-set miss is a capacity conflict', async () => {
    const { tables, controller, asAllocator, body } = await setup(
      'administrator_placement',
    );
    await controller.allocate(body({ section_id: SECTION_A }), asAllocator());
    expect(
      await refusal(
        controller.allocate(
          body({
            intent_id: SECOND_INTENT,
            student_id: LEARNER_TWO,
            section_id: SECTION_A,
          }),
          asAllocator(),
        ),
      ),
    ).toBe('SECTION_FULL');
    expect(tables.tertiary_offering_sections[0].allocated_count).toBe(1);

    const racing = await setup('administrator_placement');
    const section = racing.tables.tertiary_offering_sections[1];
    const real = racing.prisma.tertiary_offering_sections.findMany;
    racing.prisma.tertiary_offering_sections.findMany = (
      ...args: Parameters<typeof real>
    ) => {
      const rows = real(...args).map((r) => ({ ...r }));
      section.allocated_count = 2; // another worker took seats after this read
      return rows;
    };
    expect(
      await refusal(
        racing.controller.allocate(racing.body(), racing.asAllocator()),
      ),
    ).toBe('SECTION_CAPACITY_CHANGED');
    expect(racing.tables.tertiary_section_allocations).toHaveLength(0);
  });

  it('FR-018 no policy row, an unpublished offering and a foreign section refuse', async () => {
    const none = await setup('administrator_placement');
    none.tables.tertiary_section_policies.length = 0;
    expect(
      await refusal(none.controller.allocate(none.body(), none.asAllocator())),
    ).toBe('SECTION_POLICY_UNCONFIGURED');
    const unpublished = await setup('administrator_placement');
    unpublished.tables.tertiary_offering_publications.length = 0;
    expect(
      await refusal(
        unpublished.controller.allocate(
          unpublished.body(),
          unpublished.asAllocator(),
        ),
      ),
    ).toBe('SECTION_OFFERING_NOT_PUBLISHED');
    const foreign = await setup('administrator_placement');
    expect(
      await refusal(
        foreign.controller.allocate(
          foreign.body({ section_id: '77777777-7777-4777-8777-777777777777' }),
          foreign.asAllocator(),
        ),
      ),
    ).toBe('SECTION_NOT_FOUND');
  });

  it('FR-018 refuses a school outside the scope, a reused intent and an unknown learner', async () => {
    const { controller, asAllocator, body } = await setup(
      'administrator_placement',
    );
    expect(
      await refusal(controller.allocate(body(), asAllocator(OTHER_SCHOOL))),
    ).toBe('SECTION_SCHOOL_SCOPE_REFUSED');
    await controller.allocate(body(), asAllocator());
    expect(
      await refusal(
        controller.allocate(body({ student_id: LEARNER_TWO }), asAllocator()),
      ),
    ).toBe('INTENT_ID_REUSED');
    expect(
      await refusal(
        controller.allocate(
          body({
            intent_id: SECOND_INTENT,
            student_id: '88888888-8888-4888-8888-888888888888',
          }),
          asAllocator(),
        ),
      ),
    ).toBe('SECTION_STUDENT_NOT_FOUND');
  });

  it('FR-018 DTO validation rejects a malformed allocation', () => {
    const props = validateSync(
      plainToInstance(AllocateSectionDto, {
        intent_id: '',
        student_id: 'x',
        policy_version: 0,
      }),
    ).map((e) => e.property);
    expect(props).toEqual(
      expect.arrayContaining([
        'intent_id',
        'organization_id',
        'offering_id',
        'student_id',
        'section_id',
        'policy_version',
      ]),
    );
  });
});
