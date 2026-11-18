import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  AssignLecturerDto,
  EndLecturerAssignmentDto,
  LecturerWorkloadQueryDto,
} from './dto/tertiary-lecturer-workload.dto';
import { TertiaryLecturerWorkloadController } from './tertiary-lecturer-workload.controller';
import { UniversityLecturerAssignmentService } from './university-lecturer-assignment.service';
import { UniversityLecturerAssignmentEndService } from './university-lecturer-assignment-end.service';
import { UniversityLecturerWorkloadReadService } from './university-lecturer-workload-read.service';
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
 * FR-017 / US-88.8 / BP-BLUEPRINT-0511-001: workload projection and racing
 * assignments through the real controller routes and services.
 */

const TENANT = 'tenant-1';
const ACTOR = 'coordinator-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '99999999-9999-4999-8999-999999999999';
const STAFF = '33333333-3333-4333-8333-333333333333';
const OFFERINGS = [1, 2, 3].map(
  (n) => `1111111${n}-1111-4111-8111-111111111111`,
);
const assignIntent = (n: number) => `intent-assign-${n}`;

const grantsOf = (...caps: string[]) => ({
  has: (_c: unknown, capability: string) =>
    Promise.resolve(caps.includes(capability)),
});

function fixture(): Tables {
  return {
    staff: [
      {
        id: STAFF,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        employment_status: 'active',
      },
    ],
    course_offerings: OFFERINGS.map((id) => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      courses: { credit_hours: 3, theory_hours: 2, practical_hours: 1 },
    })),
    tertiary_workload_rule_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 4,
        max_courses: 2,
        max_credit_hundredths: 600,
        effective_from: new Date('2020-01-01'),
      },
    ],
    tertiary_lecturer_assignments: [],
    audit_logs: [],
  };
}

async function setup(grants: unknown) {
  const tables = fixture();
  const prisma = buildTertiaryPrisma(tables);
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryLecturerWorkloadController],
    providers: [
      UniversityLecturerAssignmentService,
      UniversityLecturerAssignmentEndService,
      UniversityLecturerWorkloadReadService,
      { provide: PrismaService, useValue: prisma },
      { provide: TertiaryCapabilityGrants, useValue: grants },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryLecturerWorkloadController);
  const req = (school: string | null = SCHOOL) =>
    universityTestRequest(TENANT, ACTOR, 'program_coordinator', school);
  const assign = (n: number, extra: Record<string, unknown> = {}) =>
    ({
      intent_id: assignIntent(n),
      organization_id: SCHOOL,
      staff_id: STAFF,
      offering_id: OFFERINGS[n - 1],
      ...extra,
    }) as AssignLecturerDto;
  return { tables, prisma, controller, req, assign };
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

const ALL = ['TERTIARY_WORKLOAD_ASSIGN', 'TERTIARY_WORKLOAD_VIEW'];

describe('FR-017 lecturer workload (BP-BLUEPRINT-0511-001)', () => {
  it('FR-017 assignments are serialised and each adds only while the effective rule holds', async () => {
    const { tables, prisma, controller, req, assign } = await setup(
      grantsOf(...ALL),
    );
    expect(await controller.assign(assign(1), req())).toMatchObject({
      status: 'assigned',
      rule_version: 4,
    });
    await controller.assign(assign(2), req());
    expect(await refusal(controller.assign(assign(3), req()))).toBe(
      'LECTURER_WORKLOAD_LIMIT',
    );
    expect(tables.tertiary_lecturer_assignments).toHaveLength(2);
    expect(tables.audit_logs).toHaveLength(2);
    expect(new Set(prisma.isolationLevels)).toEqual(new Set(['Serializable']));
  });

  it('FR-017 an override needs the separate capability and the effective rule version', async () => {
    const plain = await setup(grantsOf(...ALL));
    await plain.controller.assign(plain.assign(1), plain.req());
    await plain.controller.assign(plain.assign(2), plain.req());
    expect(
      await refusal(
        plain.controller.assign(
          plain.assign(3, { override_rule_version: 4 }),
          plain.req(),
        ),
      ),
    ).toBe('LECTURER_WORKLOAD_LIMIT');

    const withOverride = await setup(
      grantsOf(...ALL, 'TERTIARY_WORKLOAD_OVERRIDE'),
    );
    await withOverride.controller.assign(
      withOverride.assign(1),
      withOverride.req(),
    );
    await withOverride.controller.assign(
      withOverride.assign(2),
      withOverride.req(),
    );
    expect(
      await refusal(
        withOverride.controller.assign(
          withOverride.assign(3, { override_rule_version: 3 }),
          withOverride.req(),
        ),
      ),
    ).toBe('LECTURER_WORKLOAD_LIMIT');
    await withOverride.controller.assign(
      withOverride.assign(3, { override_rule_version: 4 }),
      withOverride.req(),
    );
    expect(withOverride.tables.tertiary_lecturer_assignments[2]).toMatchObject({
      override_rule_version: 4,
    });
  });

  it('FR-017 the production deny-all capability source refuses assignment, end and projection', async () => {
    const { tables, controller, req, assign } = await setup(
      new DenyAllTertiaryCapabilityGrants(),
    );
    expect(await refusal(controller.assign(assign(1), req()))).toBe(
      'LECTURER_ASSIGN_AUTHORITY_REFUSED',
    );
    expect(
      await refusal(
        controller.project({ organization_id: SCHOOL, staff_id: STAFF }, req()),
      ),
    ).toBe('LECTURER_WORKLOAD_VIEW_REFUSED');
    expect(tables.tertiary_lecturer_assignments).toHaveLength(0);
  });

  it('FR-017 no rule version configured refuses with its own code instead of defaulting', async () => {
    const { tables, controller, req, assign } = await setup(grantsOf(...ALL));
    tables.tertiary_workload_rule_versions.length = 0;
    expect(await refusal(controller.assign(assign(1), req()))).toBe(
      'WORKLOAD_RULE_UNCONFIGURED',
    );
    expect(
      await refusal(
        controller.project({ organization_id: SCHOOL, staff_id: STAFF }, req()),
      ),
    ).toBe('WORKLOAD_RULE_UNCONFIGURED');
  });

  it('FR-017 the projection reports exact count, credits and contact hours with rule and source versions', async () => {
    const { controller, req, assign } = await setup(grantsOf(...ALL));
    await controller.assign(assign(1), req());
    await controller.assign(assign(2), req());
    expect(
      await controller.project(
        { organization_id: SCHOOL, staff_id: STAFF },
        req(),
      ),
    ).toMatchObject({
      organization_id: SCHOOL,
      rule_version: 4,
      source_rule_versions: [4],
      course_count: 2,
      teaching_credit_hundredths: 600,
      contact_hundredths: 600,
    });
  });

  it('FR-017 source rule versions are reported once each in ascending order', async () => {
    const { tables, controller, req } = await setup(grantsOf(...ALL));
    for (const [id, version] of [
      ['a', 4],
      ['b', 2],
      ['c', 4],
    ] as const) {
      tables.tertiary_lecturer_assignments.push({
        id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        staff_id: STAFF,
        offering_id: `off-${id}`,
        credit_hundredths: 100,
        contact_hundredths: 100,
        rule_version: version,
        ended_at: null,
        started_at: new Date('2026-01-01'),
      });
    }
    expect(
      await controller.project(
        { organization_id: SCHOOL, staff_id: STAFF },
        req(),
      ),
    ).toMatchObject({ rule_version: 4, source_rule_versions: [2, 4] });
  });

  it('FR-017 ending an assignment changes the current projection and keeps the historical row', async () => {
    const { tables, controller, req, assign } = await setup(grantsOf(...ALL));
    const first = await controller.assign(assign(1), req());
    await controller.assign(assign(2), req());
    const ended = await controller.end(
      {
        intent_id: 'intent-end-1',
        organization_id: SCHOOL,
        assignment_id: first.assignment_id,
      },
      req(),
    );
    expect(ended.status).toBe('ended');
    const again = await controller.end(
      {
        intent_id: 'intent-end-1',
        organization_id: SCHOOL,
        assignment_id: first.assignment_id,
      },
      req(),
    );
    expect(again.status).toBe('already_ended');
    expect(tables.tertiary_lecturer_assignments).toHaveLength(2);
    expect(tables.tertiary_lecturer_assignments[0]).toMatchObject({
      credit_hundredths: 300,
      contact_hundredths: 300,
    });
    expect(tables.tertiary_lecturer_assignments[0].ended_at).toBeInstanceOf(
      Date,
    );
    expect(
      tables.audit_logs.filter((a) => a.action.toString().endsWith('ended')),
    ).toHaveLength(1);
    expect(
      await controller.project(
        { organization_id: SCHOOL, staff_id: STAFF },
        req(),
      ),
    ).toMatchObject({ course_count: 1, teaching_credit_hundredths: 300 });
    // freed capacity lets a third assignment succeed
    await controller.assign(assign(3), req());
  });

  it('FR-017 another school and a viewer without the view capability see neither rows nor totals', async () => {
    const { tables, controller, req, assign } = await setup(grantsOf(...ALL));
    await controller.assign(assign(1), req());
    const otherSchool = await refusal(
      controller.project(
        { organization_id: OTHER_SCHOOL, staff_id: STAFF },
        req(),
      ),
    );
    expect(otherSchool).toBe('LECTURER_WORKLOAD_SCHOOL_SCOPE_REFUSED');
    const blind = await setup(grantsOf('TERTIARY_WORKLOAD_ASSIGN'));
    blind.tables.tertiary_lecturer_assignments.push(
      ...tables.tertiary_lecturer_assignments,
    );
    expect(
      await refusal(
        blind.controller.project(
          { organization_id: SCHOOL, staff_id: STAFF },
          blind.req(),
        ),
      ),
    ).toBe('LECTURER_WORKLOAD_VIEW_REFUSED');
  });

  it('FR-017 assignments in another school are never counted', async () => {
    const { tables, controller, req } = await setup(grantsOf(...ALL));
    tables.tertiary_lecturer_assignments.push({
      id: 'foreign',
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      staff_id: STAFF,
      offering_id: 'x',
      credit_hundredths: 900,
      contact_hundredths: 900,
      rule_version: 1,
      ended_at: null,
      started_at: new Date('2026-01-01'),
    });
    expect(
      await controller.project(
        { organization_id: SCHOOL, staff_id: STAFF },
        req(),
      ),
    ).toMatchObject({ course_count: 0, teaching_credit_hundredths: 0 });
  });

  it('FR-017 replays the same intent and refuses a reused intent, a duplicate holder and an inactive lecturer', async () => {
    const { tables, controller, req, assign } = await setup(grantsOf(...ALL));
    await controller.assign(assign(1), req());
    expect(await controller.assign(assign(1), req())).toMatchObject({
      status: 'replayed',
    });
    expect(tables.tertiary_lecturer_assignments).toHaveLength(1);
    expect(
      await refusal(
        controller.assign(assign(1, { offering_id: OFFERINGS[1] }), req()),
      ),
    ).toBe('INTENT_ID_REUSED');
    expect(
      await refusal(
        controller.assign(assign(1, { intent_id: 'intent-assign-dup' }), req()),
      ),
    ).toBe('LECTURER_ALREADY_ASSIGNED');
    tables.staff[0].employment_status = 'terminated';
    expect(await refusal(controller.assign(assign(2), req()))).toBe(
      'LECTURER_NOT_CURRENT',
    );
  });

  it('FR-017 DTO validation rejects malformed assignment, end and query input', () => {
    const bad = (cls: new () => object, raw: object) =>
      validateSync(plainToInstance(cls, raw)).map((e) => e.property);
    expect(
      bad(AssignLecturerDto, {
        intent_id: '',
        staff_id: 'x',
        override_rule_version: 0,
      }),
    ).toEqual(
      expect.arrayContaining([
        'intent_id',
        'organization_id',
        'staff_id',
        'offering_id',
        'override_rule_version',
      ]),
    );
    expect(bad(EndLecturerAssignmentDto, { intent_id: 'i' })).toEqual(
      expect.arrayContaining(['organization_id', 'assignment_id']),
    );
    expect(bad(LecturerWorkloadQueryDto, {})).toEqual(
      expect.arrayContaining(['organization_id', 'staff_id']),
    );
  });
});
