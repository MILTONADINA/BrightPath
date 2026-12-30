import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductIntakeService } from './conduct-intake.service';
import { assertConductSchoolIntakeBudget } from './conduct-throttle';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';

/**
 * AZ-037 (INV-TENANCY-040): a conduct allegation names its learner by id. The
 * learner must be in a school where the caller holds a discipline role; a
 * learner of another school of the same tenant is the same 404 as an unknown
 * id, and nothing is written or metered against that school.
 */
const TENANT = '00000000-0000-4000-8000-00000000000a';
const ACTOR = '11111111-1111-4111-8111-111111111111';
const STUDENT_A = '22222222-2222-4222-8222-22222222222a';
const STUDENT_B = '22222222-2222-4222-8222-22222222222b';
const SCHOOL_A = '33333333-3333-4333-8333-33333333333a';
const SCHOOL_B = '33333333-3333-4333-8333-33333333333b';
const INTENT = '44444444-4444-4444-8444-444444444444';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Minimal evaluator of the Prisma filters the intake path uses. */
function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, condition]) => {
    const value = row[key];
    if (condition === null || typeof condition !== 'object') {
      return value === condition;
    }
    const filter = condition as Record<string, unknown>;
    if (Array.isArray(filter.in)) return filter.in.includes(value);
    throw new Error(`unsupported filter on ${key}`);
  });
}

const students: Row[] = [
  {
    id: STUDENT_A,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    deleted_at: null,
  },
  {
    id: STUDENT_B,
    tenant_id: TENANT,
    organization_id: SCHOOL_B,
    deleted_at: null,
  },
];

function fakePrisma(roleRows: Row[]) {
  const writes: string[] = [];
  const prisma: any = {
    students: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(students.find((s) => matches(s, where)) ?? null),
      ),
    },
    user_roles: {
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(roleRows.filter((r) => matches(r, where))),
      ),
    },
    conduct_allegations: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(() => {
        writes.push('conduct_allegations');
        return Promise.resolve({
          id: 'allegation-1',
          learner_status: 'allegation',
          triage_status: 'screened',
        });
      }),
    },
    behavior_incidents: {
      create: jest.fn(() => {
        writes.push('behavior_incidents');
        return Promise.resolve({ id: 'incident-1' });
      }),
    },
    ...auditFactsFake(),
    audit_logs: {
      create: jest.fn(() => {
        writes.push('audit_logs');
        return Promise.resolve({ id: 'audit-1' });
      }),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (fn: (client: unknown) => Promise<unknown>) => fn(prisma),
  );
  return { prisma, writes };
}

const roleRow = (role: string, organization_id: string | null) => ({
  user_id: ACTOR,
  tenant_id: TENANT,
  role,
  organization_id,
});

const dto = (student_id: string) =>
  Object.assign(new CreateConductAllegationDto(), {
    intent_id: INTENT,
    student_id,
    incident_type: 'fighting',
    severity: 'major',
    narrative: 'Synthetic report for an authorization test.',
    occurred_at: '2026-11-09T13:15:00+02:00',
    reported_at: '2026-11-09T15:00:00Z',
    school_time_zone: 'Africa/Nairobi',
    vocabulary_version: 'vocab-2026.1',
    policy_version: 'conduct-policy-7',
    reporter_contact_permitted: false,
    immediate_danger: false,
  });

function intake(prisma: PrismaService) {
  return new ConductIntakeService(prisma);
}

describe('AZ-037 conduct intake is predicated on the caller school leaf', () => {
  it('AZ-037: a school-A teacher cannot record an allegation against a school-B learner (uniform 404, no write)', async () => {
    const { prisma, writes } = fakePrisma([roleRow('teacher', SCHOOL_A)]);

    await expect(
      intake(prisma).recordAllegation(TENANT, ACTOR, dto(STUDENT_B)),
    ).rejects.toThrow(new NotFoundException('Student not found'));
    expect(prisma.conduct_allegations.findFirst).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });

  it('AZ-037: a foreign-school learner is indistinguishable from an unknown id', async () => {
    const { prisma } = fakePrisma([roleRow('teacher', SCHOOL_A)]);
    const unknown = '22222222-2222-4222-8222-22222222222f';

    const foreign = await intake(prisma)
      .recordAllegation(TENANT, ACTOR, dto(STUDENT_B))
      .catch((e: unknown) => e);
    const missing = await intake(prisma)
      .recordAllegation(TENANT, ACTOR, dto(unknown))
      .catch((e: unknown) => e);
    expect(foreign).toEqual(missing);
  });

  it('AZ-037: a caller with no discipline role (parent) is refused 403 before any learner read', async () => {
    const { prisma, writes } = fakePrisma([roleRow('parent', SCHOOL_B)]);

    await expect(
      intake(prisma).recordAllegation(TENANT, ACTOR, dto(STUDENT_B)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });

  it('AZ-037: an in-scope teacher records an allegation for a learner of their own school', async () => {
    const { prisma, writes } = fakePrisma([roleRow('teacher', SCHOOL_A)]);

    const result = await intake(prisma).recordAllegation(
      TENANT,
      ACTOR,
      dto(STUDENT_A),
    );
    expect(result.allegation_id).toBe('allegation-1');
    expect(writes).toEqual([
      'behavior_incidents',
      'conduct_allegations',
      'audit_logs',
    ]);
  });

  it('AZ-037: a tenant-wide discipline role (null school) still reaches every school', async () => {
    const { prisma } = fakePrisma([roleRow('admin', null)]);

    await expect(
      intake(prisma).recordAllegation(TENANT, ACTOR, dto(STUDENT_B)),
    ).resolves.toEqual(
      expect.objectContaining({ allegation_id: 'allegation-1' }),
    );
  });

  it('AZ-037: a school-A caller cannot consume the school-B intake budget', async () => {
    const { prisma } = fakePrisma([roleRow('teacher', SCHOOL_A)]);
    const rateLimit: any = {
      check: jest.fn().mockResolvedValue({ allowed: true }),
    };

    await assertConductSchoolIntakeBudget(
      prisma,
      rateLimit,
      undefined,
      TENANT,
      ACTOR,
      STUDENT_B,
    );
    expect(rateLimit.check).not.toHaveBeenCalled();

    await assertConductSchoolIntakeBudget(
      prisma,
      rateLimit,
      undefined,
      TENANT,
      ACTOR,
      STUDENT_A,
    );
    expect(rateLimit.check).toHaveBeenCalledWith(
      `conduct-intake:${TENANT}:${SCHOOL_A}`,
      expect.any(Number),
      expect.any(Number),
    );
  });
});
