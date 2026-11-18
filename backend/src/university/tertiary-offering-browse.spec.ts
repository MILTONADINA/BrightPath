import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BrowseOfferingsQueryDto } from './dto/tertiary-offering-browse.dto';
import { TertiaryOfferingBrowseController } from './tertiary-offering-browse.controller';
import { UniversityOfferingBrowseService } from './university-offering-browse.service';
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
 * FR-022 / US-88.10 / BP-TERTIARY-OFFERING-BROWSE-001: learner browse of the
 * published catalogue through the real controller route and service.
 */

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '99999999-9999-4999-8999-999999999999';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const OTHER_LEARNER = '44444444-4444-4444-8444-444444444444';
const offeringId = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;

const grantsOf = (...caps: string[]) => ({
  has: (_c: unknown, capability: string) =>
    Promise.resolve(caps.includes(capability)),
});
const DELEGATE = ['TERTIARY_BROWSE_DELEGATE'];

const pub = (n: number, over: Record<string, unknown> = {}) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  offering_id: offeringId(n),
  programme_key: 'BSC-CS',
  period_key: '2026-S1',
  category: n % 2 === 0 ? 'elective' : 'core',
  effective_capacity: 2,
  slot_starts_at: null,
  slot_ends_at: null,
  ...over,
});

function fixture(): Tables {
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
    tertiary_academic_period_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        period_key: '2026-S1',
        version: 1,
      },
    ],
    tertiary_browse_policies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_key: 'BSC-CS',
        version: 3,
        categories: ['core', 'elective'],
        effective_from: new Date('2020-01-01'),
      },
    ],
    tertiary_offering_publications: [
      pub(1),
      pub(2),
      pub(3),
      pub(4),
      pub(5),
      pub(6, { programme_key: 'BSC-OTHER' }),
      pub(7, { period_key: '2026-S2' }),
      pub(8, { organization_id: OTHER_SCHOOL }),
    ],
    tertiary_course_reservations: [
      { tenant_id: TENANT, offering_id: offeringId(1), outcome: 'reserved' },
      { tenant_id: TENANT, offering_id: offeringId(1), outcome: 'reserved' },
      { tenant_id: TENANT, offering_id: offeringId(2), outcome: 'released' },
    ],
  };
}

async function setup(grants: unknown = grantsOf(...DELEGATE)) {
  const tables = fixture();
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryOfferingBrowseController],
    providers: [
      UniversityOfferingBrowseService,
      { provide: PrismaService, useValue: buildTertiaryPrisma(tables) },
      { provide: TertiaryCapabilityGrants, useValue: grants },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryOfferingBrowseController);
  const service = moduleRef.get(UniversityOfferingBrowseService);
  const asRegistrar = (school: string | null = SCHOOL) =>
    universityTestRequest(TENANT, 'registrar-1', 'registrar', school);
  const asLearner = (userId = 'learner-user') =>
    universityAuthorizationContext(
      universityTestRequest(TENANT, userId, 'student', SCHOOL),
    );
  const query = (over: Record<string, unknown> = {}) =>
    ({
      organization_id: SCHOOL,
      student_id: LEARNER,
      programme_key: 'BSC-CS',
      period_key: '2026-S1',
      ...over,
    }) as BrowseOfferingsQueryDto;
  return { tables, controller, service, asRegistrar, asLearner, query };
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

describe('FR-022 published offering browse (BP-TERTIARY-OFFERING-BROWSE-001)', () => {
  it('FR-022 lists only published offerings of the exact school, programme and period; hidden ones affect neither rows nor counts', async () => {
    const { controller, asRegistrar, query } = await setup();
    const page = await controller.browse(query(), asRegistrar());
    expect(page.state).toBe('rows');
    expect(page.count).toBe(5);
    expect(page.rows.map((r) => r.offering_id)).toEqual(
      [1, 2, 3, 4, 5].map(offeringId),
    );
    expect(page.policy_version).toBe(3);
    expect(page.as_of).toEqual(expect.any(String));
  });

  it('FR-022 capacity labels are advisory and nothing is reserved or written', async () => {
    const { tables, controller, asRegistrar, query } = await setup();
    const before = JSON.stringify(tables);
    const page = await controller.browse(query(), asRegistrar());
    expect(page.rows[0]).toMatchObject({
      offering_id: offeringId(1),
      capacity: 'full',
      eligibility: 'advisory',
    });
    expect(page.rows[1]).toMatchObject({
      capacity: 'available',
      eligibility: 'advisory',
    });
    expect(JSON.stringify(tables)).toBe(before);
  });

  it('FR-022 filters by policy-selected categories and refuses a category the policy does not select', async () => {
    const { controller, asRegistrar, query } = await setup();
    const core = await controller.browse(
      query({ categories: ['core'] }),
      asRegistrar(),
    );
    expect(core.rows.map((r) => r.category)).toEqual(['core', 'core', 'core']);
    expect(core.count).toBe(3);
    expect(
      await refusal(
        controller.browse(query({ categories: ['audit'] }), asRegistrar()),
      ),
    ).toBe('BROWSE_CATEGORY_NOT_SELECTABLE');
  });

  it('FR-022 the service itself refuses a page size over 100 even if validation was bypassed', async () => {
    const { controller, asRegistrar, query } = await setup();
    expect(
      await refusal(controller.browse(query({ limit: 101 }), asRegistrar())),
    ).toBe('BROWSE_LIMIT_EXCEEDED');
  });

  it('FR-022 paginates with an opaque cursor and restarts explicitly when the query changes', async () => {
    const { controller, asRegistrar, query } = await setup();
    const first = await controller.browse(query({ limit: 2 }), asRegistrar());
    expect(first.rows).toHaveLength(2);
    expect(first.next_cursor).toEqual(expect.any(String));
    const second = await controller.browse(
      query({ limit: 2, cursor: first.next_cursor }),
      asRegistrar(),
    );
    expect(second.rows.map((r) => r.offering_id)).toEqual(
      [3, 4].map(offeringId),
    );
    const last = await controller.browse(
      query({ limit: 2, cursor: second.next_cursor }),
      asRegistrar(),
    );
    expect(last.rows).toHaveLength(1);
    expect(last.next_cursor).toBeUndefined();
    expect(
      await refusal(
        controller.browse(
          query({ limit: 2, categories: ['core'], cursor: first.next_cursor }),
          asRegistrar(),
        ),
      ),
    ).toBe('BROWSE_CURSOR_RESTART');
    expect(
      await refusal(
        controller.browse(query({ cursor: 'garbage' }), asRegistrar()),
      ),
    ).toBe('BROWSE_CURSOR_RESTART');
  });

  it('FR-022 revoked membership refuses and an empty result stays distinct from an unconfigured policy', async () => {
    const revoked = await setup();
    revoked.tables.student_program_enrollments[0].status = 'withdrawn';
    expect(
      await refusal(
        revoked.controller.browse(revoked.query(), revoked.asRegistrar()),
      ),
    ).toBe('BROWSE_MEMBERSHIP_REVOKED');

    const empty = await setup();
    empty.tables.tertiary_offering_publications.length = 0;
    expect(
      await empty.controller.browse(empty.query(), empty.asRegistrar()),
    ).toMatchObject({ state: 'empty', count: 0, rows: [] });

    const none = await setup();
    none.tables.tertiary_browse_policies.length = 0;
    expect(
      await refusal(none.controller.browse(none.query(), none.asRegistrar())),
    ).toBe('BROWSE_POLICY_UNCONFIGURED');

    const noPeriod = await setup();
    expect(
      await refusal(
        noPeriod.controller.browse(
          noPeriod.query({ period_key: '2030-S1' }),
          noPeriod.asRegistrar(),
        ),
      ),
    ).toBe('BROWSE_PERIOD_UNKNOWN');
  });

  it('FR-022 a learner browses for themself; another learner, an undelegated caller and another school are refused', async () => {
    const { service, controller, asLearner, asRegistrar, query } =
      await setup();
    expect((await service.browse(asLearner(), query())).count).toBe(5);
    expect(
      await refusal(service.browse(asLearner('other-user'), query())),
    ).toBe('LEARNER_ACCESS_WRONG_LEARNER');
    const denied = await setup(new DenyAllTertiaryCapabilityGrants());
    expect(
      await refusal(
        denied.controller.browse(denied.query(), denied.asRegistrar()),
      ),
    ).toBe('BROWSE_DELEGATE_AUTHORITY_REFUSED');
    expect(
      await refusal(
        controller.browse(
          query({ organization_id: OTHER_SCHOOL }),
          asRegistrar(),
        ),
      ),
    ).toBe('LEARNER_ACCESS_SCHOOL_SCOPE_REFUSED');
  });

  it('FR-022 DTO validation caps the page size at 100 and parses comma separated categories', () => {
    const over = plainToInstance(BrowseOfferingsQueryDto, {
      organization_id: SCHOOL,
      student_id: LEARNER,
      programme_key: 'BSC-CS',
      period_key: '2026-S1',
      limit: '101',
    });
    expect(validateSync(over).map((e) => e.property)).toContain('limit');
    const ok = plainToInstance(BrowseOfferingsQueryDto, {
      organization_id: SCHOOL,
      student_id: LEARNER,
      programme_key: 'BSC-CS',
      period_key: '2026-S1',
      limit: '100',
      categories: 'core,elective',
    });
    expect(validateSync(ok)).toHaveLength(0);
    expect(ok.categories).toEqual(['core', 'elective']);
    expect(
      validateSync(plainToInstance(BrowseOfferingsQueryDto, {})).map(
        (e) => e.property,
      ),
    ).toEqual(
      expect.arrayContaining([
        'organization_id',
        'student_id',
        'programme_key',
        'period_key',
      ]),
    );
  });
});
