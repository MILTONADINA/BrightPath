/**
 * SEC-009 / INV-TENANCY-034 and ADR-006 / INV-TENANCY-009: the school an exam
 * slot is filed under is derived server-side. One named school is validated,
 * never trusted; several candidates are refused, never guessed; a group is
 * not an operational school; and nothing outside the caller's scope resolves.
 */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  EXAM_SLOT_NOT_FOUND,
  requireScopedExamSlot,
  requireSlotInvigilator,
  resolveSlotOrganizationId,
} from './exam-slot-scope.helper';

const TENANT = 'tenant-a';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const tenantWide = { tenantWide: true, organizationIds: [] };
const schools = (...ids: string[]) => ({
  tenantWide: false,
  organizationIds: ids,
});

function database(
  answers: {
    organization?: unknown;
    schools?: unknown[];
    staff?: unknown;
    slot?: unknown;
  } = {},
) {
  return {
    organizations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          'organization' in answers ? answers.organization : { id: SCHOOL_A },
        ),
      findMany: jest.fn().mockResolvedValue(answers.schools ?? []),
    },
    staff: {
      findFirst: jest.fn().mockResolvedValue(answers.staff ?? null),
    },
    exam_timetable_slots: {
      findFirst: jest.fn().mockResolvedValue(answers.slot ?? null),
    },
  };
}

const resolve = (
  db: unknown,
  scope: unknown,
  named: readonly string[] = [],
): Promise<string> =>
  resolveSlotOrganizationId(db as never, TENANT, scope as never, named);

describe('resolveSlotOrganizationId', () => {
  it('validates the one named school inside the tenant and excludes groups', async () => {
    const db = database();

    await expect(resolve(db, schools(SCHOOL_A), [SCHOOL_A])).resolves.toBe(
      SCHOOL_A,
    );

    expect(db.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: SCHOOL_A, tenant_id: TENANT, type: { not: 'group' } },
      select: { id: true },
    });
    expect(db.organizations.findMany).not.toHaveBeenCalled();
  });

  it('treats the same school named twice as one school', async () => {
    const db = database();

    await expect(
      resolve(db, schools(SCHOOL_A), [SCHOOL_A, SCHOOL_A]),
    ).resolves.toBe(SCHOOL_A);
  });

  it('refuses two named schools before any read', async () => {
    const db = database();

    await expect(resolve(db, tenantWide, [SCHOOL_A, SCHOOL_B])).rejects.toThrow(
      new ForbiddenException('Name exactly one school for this exam slot'),
    );

    expect(db.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a named group, or an unknown id, exactly like a missing school', async () => {
    const db = database({ organization: null });

    await expect(resolve(db, tenantWide, ['group-1'])).rejects.toThrow(
      new NotFoundException('School not found'),
    );
  });

  it('refuses a named school outside the caller scope', async () => {
    const db = database({ organization: { id: SCHOOL_B } });

    await expect(
      resolve(db, schools(SCHOOL_A), [SCHOOL_B]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('files under the only school of a school-scoped caller when none is named', async () => {
    const db = database();

    await expect(resolve(db, schools(SCHOOL_A))).resolves.toBe(SCHOOL_A);

    expect(db.organizations.findFirst.mock.calls[0][0].where.id).toBe(SCHOOL_A);
  });

  it.each([
    ['two schools', schools(SCHOOL_A, SCHOOL_B)],
    ['no school', schools()],
  ])(
    'never guesses for a school-scoped caller holding %s',
    async (_l, scope) => {
      const db = database();

      await expect(resolve(db, scope)).rejects.toThrow(
        new ForbiddenException(
          'You hold several schools; name the school this exam slot belongs to',
        ),
      );

      expect(db.organizations.findFirst).not.toHaveBeenCalled();
    },
  );

  it('files a tenant-wide caller under the only non-group school of the tenant', async () => {
    const db = database({ schools: [{ id: SCHOOL_A }] });

    await expect(resolve(db, tenantWide)).resolves.toBe(SCHOOL_A);

    expect(db.organizations.findMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, type: { not: 'group' } },
      select: { id: true },
      take: 2,
    });
  });

  it('refuses a tenant-wide caller when the tenant has no school', async () => {
    const db = database({ schools: [] });

    await expect(resolve(db, tenantWide)).rejects.toThrow(
      new NotFoundException('School not found'),
    );
  });

  it('never guesses for a tenant-wide caller when the tenant has several schools', async () => {
    const db = database({ schools: [{ id: SCHOOL_A }, { id: SCHOOL_B }] });

    await expect(resolve(db, tenantWide)).rejects.toThrow(
      new ForbiddenException(
        'This tenant holds several schools; name the school this exam slot belongs to',
      ),
    );

    expect(db.organizations.findFirst).not.toHaveBeenCalled();
  });
});

describe('requireScopedExamSlot and requireSlotInvigilator', () => {
  it('a slot outside the caller schools is not found', async () => {
    const db = database({ slot: null });

    await expect(
      requireScopedExamSlot(
        db as never,
        'slot-1',
        TENANT,
        schools(SCHOOL_A) as never,
      ),
    ).rejects.toThrow(new NotFoundException(EXAM_SLOT_NOT_FOUND));

    expect(
      db.exam_timetable_slots.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: 'slot-1',
      tenant_id: TENANT,
      deleted_at: null,
    });
  });

  it('an invigilator must be live staff of the tenant, or is not found', async () => {
    const db = database({ staff: null });

    await expect(
      requireSlotInvigilator(
        db as never,
        'staff-1',
        TENANT,
        SCHOOL_A,
        tenantWide as never,
      ),
    ).rejects.toThrow(new NotFoundException('Invigilator not found'));

    expect(db.staff.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'staff-1',
      tenant_id: TENANT,
      deleted_at: null,
    });
  });
});
