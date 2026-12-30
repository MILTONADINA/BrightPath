import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryStatsService } from './disciplinary-stats.service';
import { findScopedSanctions } from './disciplinary-sanction-update.helper';
import { createScopedSanction } from './disciplinary-sanction-create.helper';
import { DisciplinaryController } from './disciplinary.controller';
import { DisciplinarySanctionsController } from './disciplinary-sanctions.controller';

/**
 * AZ-037 regression guard for the legacy discipline routes (refuted on
 * 2026-12-04): a school-A discipline caller names a school-B learner by id.
 * The fake Prisma EVALUATES the where the services build (tenant, learner and
 * the nested `students` / `behavior_incidents` relations with the school leaf).
 */
const TENANT = '00000000-0000-4000-8000-00000000000a';
const ACTOR = '00000000-0000-4000-8000-0000000000ac';
const STUDENT_A = '10000000-0000-4000-8000-00000000000a';
const STUDENT_B = '10000000-0000-4000-8000-00000000000b';
const SCHOOL_A = '30000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '30000000-0000-4000-8000-00000000000b';
const INCIDENT_B = '40000000-0000-4000-8000-00000000000b';
const actor = { tenantId: TENANT, actorId: ACTOR };

type Row = Record<string, unknown>;

const tables: Record<string, Row[]> = {
  students: [
    { id: STUDENT_A, tenant_id: TENANT, organization_id: SCHOOL_A },
    { id: STUDENT_B, tenant_id: TENANT, organization_id: SCHOOL_B },
  ],
  behavior_incidents: [
    {
      id: 'inc-a',
      tenant_id: TENANT,
      student_id: STUDENT_A,
      deleted_at: null,
    },
    {
      id: INCIDENT_B,
      tenant_id: TENANT,
      student_id: STUDENT_B,
      deleted_at: null,
    },
  ],
  disciplinary_sanctions: [
    {
      id: 'san-a',
      tenant_id: TENANT,
      student_id: STUDENT_A,
      incident_id: 'inc-a',
      status: 'active',
    },
    {
      id: 'san-b',
      tenant_id: TENANT,
      student_id: STUDENT_B,
      incident_id: INCIDENT_B,
      status: 'active',
    },
  ],
  counseling_sessions: [],
};

/** Singular relations: field name -> (target table, foreign key on the row). */
const RELATIONS: Record<string, [string, string]> = {
  students: ['students', 'student_id'],
  behavior_incidents: ['behavior_incidents', 'incident_id'],
};

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'OR') {
      return (condition as Row[]).some((w) => matches(row, w));
    }
    const relation = RELATIONS[key];
    if (relation && !(key in row)) {
      const [table, fk] = relation;
      const target = tables[table].find((r) => r.id === row[fk]);
      return !!target && matches(target, condition as Row);
    }
    const value = row[key];
    if (condition === null || typeof condition !== 'object') {
      return value === condition;
    }
    const filter = condition as Row;
    if (Array.isArray(filter.in)) return filter.in.includes(value);
    throw new Error(`unsupported filter ${key}`);
  });
}

function fakePrisma(roleRows: Row[]) {
  const writes: string[] = [];
  const table = (name: string) => ({
    findFirst: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(tables[name].find((r) => matches(r, where)) ?? null),
    ),
    findMany: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(tables[name].filter((r) => matches(r, where))),
    ),
    count: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(tables[name].filter((r) => matches(r, where)).length),
    ),
    groupBy: jest.fn(() => Promise.resolve([])),
    create: jest.fn(() => {
      writes.push(name);
      return Promise.resolve({ id: `${name}-new` });
    }),
  });
  const prisma: any = {
    students: table('students'),
    behavior_incidents: table('behavior_incidents'),
    disciplinary_sanctions: table('disciplinary_sanctions'),
    disciplinary_hearings: table('disciplinary_sanctions'),
    counseling_sessions: table('counseling_sessions'),
    audit_logs: table('audit_logs'),
    user_roles: {
      findMany: jest.fn(() => Promise.resolve(roleRows)),
    },
  };
  prisma.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
    work(prisma),
  );
  return { prisma, writes };
}

const MASTER_A = [{ role: 'discipline_master', organization_id: SCHOOL_A }];

describe('AZ-037 legacy discipline records by learner id across schools', () => {
  it('AZ-037: a school-A discipline master listing incidents by a school-B learner id gets nothing', async () => {
    const { prisma } = fakePrisma(MASTER_A);
    const service = new DisciplinaryIncidentsService(prisma);

    const page = await service.findAllIncidents(actor, {
      studentId: STUDENT_B,
    });
    expect(page).toEqual(
      expect.objectContaining({
        meta: expect.objectContaining({ total: 0 }),
      }),
    );
    await expect(
      service.findIncidentById(INCIDENT_B, actor),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('AZ-037: a school-A discipline master listing sanctions by a school-B learner id gets nothing', async () => {
    const { prisma } = fakePrisma(MASTER_A);

    const page = await findScopedSanctions(prisma, actor, {
      studentId: STUDENT_B,
    });
    expect(page).toEqual(
      expect.objectContaining({
        meta: expect.objectContaining({ total: 0 }),
      }),
    );
    const own = await findScopedSanctions(prisma, actor, {
      studentId: STUDENT_A,
    });
    expect(own).toEqual(
      expect.objectContaining({
        meta: expect.objectContaining({ total: 1 }),
      }),
    );
  });

  it('AZ-037: a school-A discipline master cannot sanction a school-B learner (404, no write)', async () => {
    const { prisma, writes } = fakePrisma(MASTER_A);

    await expect(
      createScopedSanction(
        prisma,
        actor,
        {
          incident_id: INCIDENT_B,
          student_id: STUDENT_B,
          sanction_type: 'detention',
          start_date: '2026-12-01',
        },
        { approvalReference: 'ref-1', approverId: ACTOR },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(writes).toEqual([]);
  });

  it('AZ-037: a school-A counselor behaviour summary of a school-B learner is empty', async () => {
    const { prisma } = fakePrisma(MASTER_A);
    const access: any = {
      ownCounselor: jest.fn().mockResolvedValue('counselor-1'),
    };
    const service = new DisciplinaryStatsService(prisma, access);

    const summary = await service.getStudentBehaviorSummary(STUDENT_B, actor, {
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    });
    expect(summary.recentIncidents).toEqual([]);
    expect(summary.activeSanctions).toEqual([]);
    expect(summary.totalIncidents).toBe(0);
  });

  it('AZ-037: a caller with no discipline role row (parent) is 403 before any record read', async () => {
    const { prisma } = fakePrisma([
      { role: 'parent', organization_id: SCHOOL_B },
    ]);
    const service = new DisciplinaryIncidentsService(prisma);

    await expect(
      service.findAllIncidents(actor, { studentId: STUDENT_B }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.behavior_incidents.findMany).not.toHaveBeenCalled();
  });

  it('AZ-037: learner-facing roles are admitted to no legacy discipline route', () => {
    const reflector = new Reflector();
    const handlers = [
      DisciplinaryController.prototype.findAllIncidents,
      DisciplinaryController.prototype.findIncident,
      DisciplinaryController.prototype.updateIncident,
      DisciplinarySanctionsController.prototype.findSanctions,
      DisciplinarySanctionsController.prototype.createSanction,
    ];
    for (const handler of handlers) {
      const roles = reflector.get<string[]>(ROLES_KEY, handler);
      expect(roles.length).toBeGreaterThan(0);
      for (const role of [UserRole.PARENT, UserRole.STUDENT, UserRole.NURSE]) {
        expect(roles).not.toContain(role);
      }
    }
  });
});
