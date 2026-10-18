import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assignSchoolPrincipal } from './owner-principal-assign.helper';

const TENANT = 'tenant-1';
const SCHOOL = 'school-1';
const ORG = 'org-1';
const OTHER_ORG = 'org-2';
const USER = 'user-1';
// Tagged so a principal_id written from any other source cannot pass for this.
const PROFILE = 'PROFILE-OF-ELIGIBLE-PRINCIPAL-P1';

type StaffRow = {
  id: string;
  user_id: string;
  profile_id: string | null;
  organization_id: string;
  designation: string;
  employment_status: string;
};

const activePrincipalStaff: StaffRow = {
  id: 'staff-1',
  user_id: USER,
  profile_id: PROFILE,
  organization_id: ORG,
  designation: 'Principal',
  employment_status: 'active',
};

function buildPrisma(overrides: {
  school?: { id: string; organization_id: string | null } | null;
  staff?: StaffRow | null;
  existingRole?: { id: string } | null;
  profile?: { id: string } | null;
  updatedCount?: number;
}) {
  const prisma = {
    schools: {
      findFirst: jest.fn(async () =>
        overrides.school === undefined
          ? { id: SCHOOL, organization_id: ORG }
          : overrides.school,
      ),
      updateMany: jest.fn(async () => ({
        count: overrides.updatedCount ?? 1,
      })),
    },
    staff: {
      findFirst: jest.fn(async () =>
        overrides.staff === undefined ? activePrincipalStaff : overrides.staff,
      ),
    },
    user_roles: {
      findFirst: jest.fn(async () => overrides.existingRole ?? null),
      create: jest.fn(async () => ({ id: 'role-1' })),
    },
    profiles: {
      findFirst: jest.fn(async () =>
        overrides.profile === undefined ? { id: PROFILE } : overrides.profile,
      ),
    },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return prisma;
}

const run = (prisma: ReturnType<typeof buildPrisma>) =>
  assignSchoolPrincipal(
    prisma as unknown as PrismaService,
    SCHOOL,
    USER,
    TENANT,
  );

describe('assignSchoolPrincipal (F1001)', () => {
  it('assigns an eligible in-organization principal and grants the role', async () => {
    const prisma = buildPrisma({});

    await expect(run(prisma)).resolves.toEqual({
      success: true,
      staffId: 'staff-1',
    });

    expect(prisma.schools.updateMany).toHaveBeenCalledWith({
      where: { id: SCHOOL, tenant_id: TENANT },
      data: { principal_id: PROFILE, updated_at: expect.any(Date) },
    });
    expect(prisma.user_roles.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        user_id: USER,
        organization_id: ORG,
        role: 'principal',
      },
    });
    // Everything happened inside one transaction.
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('does not duplicate a principal role the target already holds', async () => {
    const prisma = buildPrisma({ existingRole: { id: 'role-existing' } });

    await expect(run(prisma)).resolves.toEqual({
      success: true,
      staffId: 'staff-1',
    });
    expect(prisma.user_roles.create).not.toHaveBeenCalled();
    expect(prisma.schools.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        user_id: USER,
        role: { in: ['principal', 'tvet_principal'] },
        OR: [{ organization_id: ORG }, { organization_id: null }],
      },
      select: { id: true },
    });
  });

  it('accepts a role-holder whose HR designation is not "principal"', async () => {
    const prisma = buildPrisma({
      staff: { ...activePrincipalStaff, designation: 'Head Teacher' },
      existingRole: { id: 'role-existing' },
    });

    await expect(run(prisma)).resolves.toMatchObject({ success: true });
    expect(prisma.schools.updateMany).toHaveBeenCalledTimes(1);
  });

  it('rejects an active TEACHER with no principal designation or role', async () => {
    const prisma = buildPrisma({
      staff: { ...activePrincipalStaff, designation: 'Teacher' },
    });

    await expect(run(prisma)).rejects.toThrow(BadRequestException);
    expect(prisma.schools.updateMany).not.toHaveBeenCalled();
    expect(prisma.user_roles.create).not.toHaveBeenCalled();
  });

  it('rejects TERMINATED staff that were never soft-deleted', async () => {
    const prisma = buildPrisma({
      staff: { ...activePrincipalStaff, employment_status: 'terminated' },
    });

    await expect(run(prisma)).rejects.toThrow(BadRequestException);
    expect(prisma.schools.updateMany).not.toHaveBeenCalled();
  });

  it('rejects staff from ANOTHER organization in the same tenant', async () => {
    const prisma = buildPrisma({
      staff: { ...activePrincipalStaff, organization_id: OTHER_ORG },
    });

    await expect(run(prisma)).rejects.toThrow(BadRequestException);
    expect(prisma.schools.updateMany).not.toHaveBeenCalled();
  });

  it('never blanks principal_id when the staff row has no profile_id', async () => {
    const prisma = buildPrisma({
      staff: { ...activePrincipalStaff, profile_id: null },
      profile: { id: USER },
    });

    await expect(run(prisma)).resolves.toMatchObject({ success: true });
    expect(prisma.schools.updateMany).toHaveBeenCalledWith({
      where: { id: SCHOOL, tenant_id: TENANT },
      data: { principal_id: USER, updated_at: expect.any(Date) },
    });
  });

  it('rejects a target with no active profile rather than writing a dangling id', async () => {
    const prisma = buildPrisma({ profile: null });

    await expect(run(prisma)).rejects.toThrow(BadRequestException);
    expect(prisma.schools.updateMany).not.toHaveBeenCalled();
  });

  it('404s for a school outside the caller tenant', async () => {
    const prisma = buildPrisma({ school: null });

    await expect(run(prisma)).rejects.toThrow(NotFoundException);
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('404s when the staff member does not exist in this tenant', async () => {
    const prisma = buildPrisma({ staff: null });

    await expect(run(prisma)).rejects.toThrow(NotFoundException);
    expect(prisma.schools.updateMany).not.toHaveBeenCalled();
  });

  it('404s instead of reporting success when the school row moved mid-request', async () => {
    const prisma = buildPrisma({ updatedCount: 0 });

    await expect(run(prisma)).rejects.toThrow(NotFoundException);
  });

  it('rejects a school with no organization instead of assigning blind', async () => {
    const prisma = buildPrisma({
      school: { id: SCHOOL, organization_id: null },
    });

    await expect(run(prisma)).rejects.toThrow(BadRequestException);
    expect(prisma.schools.updateMany).not.toHaveBeenCalled();
  });
});
