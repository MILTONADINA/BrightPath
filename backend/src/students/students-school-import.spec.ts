import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { CreateStudentDto } from './dto/create-student.dto';
import type { ImportStudentRecordDto } from './dto/import-student-record.dto';
import { StudentsEnrollOpsService } from './students-enroll-ops.service';
import { StudentsMutationsService } from './students-mutations.service';

/** Feature 36 FR-002: the creation sink reserves and commits a student seat in its transaction. */
function seatReservation() {
  const commit = jest.fn().mockResolvedValue(undefined);
  return {
    hold: jest.fn().mockResolvedValue({ reservationId: 'seat-1', commit }),
    commit,
  };
}

/**
 * Regression, module students: school and role scope on student writes
 * (INV-TENANCY-002 / INV-TENANCY-024). Prisma fakes filter the real `where`
 * clause, so a missing predicate shows up as a write that succeeds, not as a
 * call-shape assertion.
 */

jest.mock('../entitlements/tenant-seat-quota.helper', () => ({
  assertTenantSeatAvailable: jest.fn().mockResolvedValue(undefined),
}));

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') return (want as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (want as Where[]).every((w) => matches(row, w));
    if (want === null) return row[key] === null || row[key] === undefined;
    if (want && typeof want === 'object') {
      if ('in' in want)
        return ((want as { in: unknown[] }).in ?? []).includes(row[key]);
      return true; // relation filters are not modelled by this fixture
    }
    return row[key] === want;
  });
}

function fakeDb(tables: Record<string, Row[]>) {
  const delegates: Record<string, Record<string, jest.Mock>> = {};
  const delegate = (name: string) => {
    if (!tables[name]) tables[name] = [];
    const rows = tables[name];
    return (delegates[name] ??= {
      findFirst: jest.fn(
        async (a?: { where?: Where }) =>
          rows.find((r) => matches(r, a?.where)) ?? null,
      ),
      findUnique: jest.fn(
        async (a?: { where?: Where }) =>
          rows.find((r) => matches(r, a?.where)) ?? null,
      ),
      findMany: jest.fn(async (a?: { where?: Where; take?: number }) =>
        rows.filter((r) => matches(r, a?.where)).slice(0, a?.take ?? undefined),
      ),
      create: jest.fn(async (a: { data: Row }) => {
        const row = { id: `${name}-${rows.length + 1}`, ...a.data };
        rows.push(row);
        return row;
      }),
      updateMany: jest.fn(async (a: { where?: Where; data: Row }) => {
        const hit = rows.filter((r) => matches(r, a.where));
        hit.forEach((r) => Object.assign(r, a.data));
        return { count: hit.length };
      }),
    });
  };
  const db: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, key: string) => {
        if (key === '$transaction')
          return jest.fn(async (arg: unknown) =>
            typeof arg === 'function' ? arg(db) : arg,
          );
        return delegate(key);
      },
    },
  );
  return { db, delegates };
}

const T = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';

describe('students repro: school and role scope on student writes (INV-TENANCY-002 / 013)', () => {
  describe('legacy import (StudentsEnrollOpsService.importRecord)', () => {
    const importDto = (profile_id: string): ImportStudentRecordDto => ({
      profile_id,
      admission_number: 'ADM-100',
      date_of_birth: '2012-03-04',
      gender: 'female',
      status: 'enrolled',
      admission_date: '2026-08-17',
    });

    function build(profileId: string, profileOrg: string, roles: Row[]) {
      const { db } = fakeDb({
        profiles: [
          {
            id: 'admin-a',
            tenant_id: T,
            organization_id: SCHOOL_A,
            full_name: 'Admin A',
          },
          {
            id: profileId,
            tenant_id: T,
            organization_id: profileOrg,
            full_name: 'Imported Person',
          },
        ],
        user_roles: roles,
        organizations: [
          { id: SCHOOL_A, tenant_id: T },
          { id: SCHOOL_B, tenant_id: T },
        ],
        students: [],
        tenants: [{ id: T, timezone: 'Africa/Nairobi' }],
      });
      const mutations = {
        create: jest.fn(async () => ({ id: 'new-student' })),
      };
      const service = new StudentsEnrollOpsService(
        db as never as PrismaService,
        mutations as never as StudentsMutationsService,
      );
      return { service, mutations };
    }

    it('refuses a profile that belongs to a sibling school, as it would a missing one', async () => {
      // prof-b holds a student row in school B, so only the school scope refuses it.
      const { service, mutations } = build('prof-b', SCHOOL_B, [
        {
          user_id: 'admin-a',
          tenant_id: T,
          organization_id: SCHOOL_A,
          role: 'admin',
        },
        {
          user_id: 'prof-b',
          tenant_id: T,
          organization_id: SCHOOL_B,
          role: 'student',
        },
      ]);
      await expect(
        service.importRecord(importDto('prof-b'), 'admin-a'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mutations.create).not.toHaveBeenCalled();
    });

    it('refuses a profile whose only role is parent (no student role row)', async () => {
      const { service, mutations } = build('prof-p', SCHOOL_A, [
        {
          user_id: 'admin-a',
          tenant_id: T,
          organization_id: SCHOOL_A,
          role: 'admin',
        },
        {
          user_id: 'prof-p',
          tenant_id: T,
          organization_id: SCHOOL_A,
          role: 'parent',
        },
      ]);
      await expect(
        service.importRecord(importDto('prof-p'), 'admin-a'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mutations.create).not.toHaveBeenCalled();
    });

    // Positive control: a scope tightening must not refuse a legitimate import.
    it('still imports a student profile of the caller school (positive control)', async () => {
      const { service, mutations } = build('prof-s', SCHOOL_A, [
        {
          user_id: 'admin-a',
          tenant_id: T,
          organization_id: SCHOOL_A,
          role: 'admin',
        },
        {
          user_id: 'prof-s',
          tenant_id: T,
          organization_id: SCHOOL_A,
          role: 'student',
        },
      ]);
      await expect(
        service.importRecord(importDto('prof-s'), 'admin-a'),
      ).resolves.toEqual({ id: 'new-student' });
      expect(mutations.create).toHaveBeenCalledWith(
        expect.anything(),
        'admin-a',
        expect.objectContaining({
          profileId: 'prof-s',
          organizationId: SCHOOL_A,
        }),
      );
    });
  });

  describe('create (StudentsMutationsService.create)', () => {
    it('writes the student under the school of the authorizing role row, not the profile school', async () => {
      const { db, delegates } = fakeDb({
        profiles: [{ id: 'admin-a', tenant_id: T, organization_id: SCHOOL_B }],
        user_roles: [
          {
            user_id: 'admin-a',
            tenant_id: T,
            organization_id: SCHOOL_A,
            role: 'admin',
          },
        ],
        organizations: [
          { id: SCHOOL_A, tenant_id: T },
          { id: SCHOOL_B, tenant_id: T },
        ],
        tenants: [{ id: T, timezone: 'Africa/Nairobi' }],
        students: [],
      });
      const helpers = {
        attachGuardian: jest.fn(),
        attachMedicalRecord: jest.fn(),
        attachEnrollment: jest.fn(),
      };
      const consent = {
        getPolicy: jest.fn(async () => ({ enabled: false })),
        enforceAtCreation: jest.fn(() => ({ age: 14, isMinor: false })),
        recordConsent: jest.fn(),
      };
      const audit = { log: jest.fn() };
      const service = new StudentsMutationsService(
        db as never as PrismaService,
        audit as never,
        helpers as never,
        consent as never,
        seatReservation() as never,
      );
      const dto: CreateStudentDto = {
        first_name: 'Asha',
        last_name: 'Mwangi',
        admission_number: 'ADM-200',
        date_of_birth: '2012-03-04',
        gender: 'female',
        enrollment_date: '2026-08-17',
      };

      await service.create(dto, 'admin-a');

      const created = delegates.students.create.mock.calls[0][0].data as Row;
      // INV-TENANCY-002: the org must come from the role row that authorized
      // the route (school A). The fixture's profile home school is B.
      expect(created.organization_id).toBe(SCHOOL_A);
    });

    // Positive control: a tenant-wide admin keeps the profile's school.
    it('keeps the profile school for a tenant-wide admin (positive control)', async () => {
      const { db, delegates } = fakeDb({
        profiles: [{ id: 'admin-a', tenant_id: T, organization_id: SCHOOL_B }],
        user_roles: [
          {
            user_id: 'admin-a',
            tenant_id: T,
            organization_id: null,
            role: 'admin',
          },
        ],
        organizations: [
          { id: SCHOOL_A, tenant_id: T },
          { id: SCHOOL_B, tenant_id: T },
        ],
        tenants: [{ id: T, timezone: 'Africa/Nairobi' }],
        students: [],
      });
      const helpers = {
        attachGuardian: jest.fn(),
        attachMedicalRecord: jest.fn(),
        attachEnrollment: jest.fn(),
      };
      const consent = {
        getPolicy: jest.fn(async () => ({ enabled: false })),
        enforceAtCreation: jest.fn(() => ({ age: 14, isMinor: false })),
        recordConsent: jest.fn(),
      };
      const audit = { log: jest.fn() };
      const service = new StudentsMutationsService(
        db as never as PrismaService,
        audit as never,
        helpers as never,
        consent as never,
        seatReservation() as never,
      );
      const dto: CreateStudentDto = {
        first_name: 'Asha',
        last_name: 'Mwangi',
        admission_number: 'ADM-201',
        date_of_birth: '2012-03-04',
        gender: 'female',
        enrollment_date: '2026-08-17',
      };

      await service.create(dto, 'admin-a');

      const created = delegates.students.create.mock.calls[0][0].data as Row;
      expect(created.organization_id).toBe(SCHOOL_B);
    });
  });
});
