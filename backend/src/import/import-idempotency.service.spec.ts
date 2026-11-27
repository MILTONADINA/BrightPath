import { ImportIdempotencyService } from './import-idempotency.service';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] } as const;
const SCHOOL_A = {
  tenantWide: false,
  organizationIds: ['school-a'],
} as const;

type PrismaMock = {
  profiles: { findUnique: jest.Mock; findFirst: jest.Mock };
  staff: { findFirst: jest.Mock };
  students: { findFirst: jest.Mock };
};

describe('ImportIdempotencyService', () => {
  let service: ImportIdempotencyService;
  let prisma: PrismaMock;

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
      staff: { findFirst: jest.fn() },
      students: { findFirst: jest.fn() },
    };
    service = new ImportIdempotencyService(prisma as never);
  });

  const withTenant = (t: string | null) =>
    prisma.profiles.findUnique.mockResolvedValue(t ? { tenant_id: t } : null);

  describe('checkStaff', () => {
    it('returns not-found when no tenant', async () => {
      withTenant(null);
      expect(
        await service.checkStaff('u1', 'a@b.c', 'E1', TENANT_WIDE),
      ).toEqual({
        exists: false,
      });
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    });

    it('matches by employee number (deleted_at null, tenant-scoped)', async () => {
      withTenant('t1');
      prisma.staff.findFirst.mockResolvedValue({ id: 's1' });
      expect(
        await service.checkStaff('u1', 'a@b.c', 'E1', TENANT_WIDE),
      ).toEqual({
        exists: true,
        id: 's1',
      });
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', staff_number: 'E1', deleted_at: null },
        select: { id: true },
      });
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });

    it('falls back to email when no staff-number match', async () => {
      withTenant('t1');
      prisma.staff.findFirst.mockResolvedValue(null);
      prisma.profiles.findFirst.mockResolvedValue({ id: 'p1' });
      expect(
        await service.checkStaff('u1', 'a@b.c', 'E1', TENANT_WIDE),
      ).toEqual({
        exists: true,
        id: 'p1',
      });
      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', email: 'a@b.c' },
        select: { id: true },
      });
    });

    it('returns not-found when neither matches', async () => {
      withTenant('t1');
      prisma.staff.findFirst.mockResolvedValue(null);
      prisma.profiles.findFirst.mockResolvedValue(null);
      expect(
        await service.checkStaff('u1', 'a@b.c', undefined, TENANT_WIDE),
      ).toEqual({ exists: false });
    });

    it('skips staff lookup when only email given', async () => {
      withTenant('t1');
      prisma.profiles.findFirst.mockResolvedValue(null);
      await service.checkStaff('u1', 'a@b.c', undefined, TENANT_WIDE);
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    });

    it('INV-TENANCY-002 hides school-B staff-number and email matches', async () => {
      withTenant('t1');
      const foreignWhenUnscoped = async ({
        where,
      }: {
        where: { organization_id?: { in?: string[] } };
      }) =>
        where.organization_id?.in?.includes('school-a')
          ? null
          : { id: 'school-b-match' };
      prisma.staff.findFirst.mockImplementation(foreignWhenUnscoped);
      prisma.profiles.findFirst.mockImplementation(foreignWhenUnscoped);

      expect(
        await service.checkStaff('u1', 'b@school.test', 'B-01', SCHOOL_A),
      ).toEqual({ exists: false });
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          organization_id: { in: ['school-a'] },
          staff_number: 'B-01',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          organization_id: { in: ['school-a'] },
          email: 'b@school.test',
        },
        select: { id: true },
      });
    });
  });

  describe('checkStudent', () => {
    it('returns not-found when no tenant', async () => {
      withTenant(null);
      expect(await service.checkStudent('u1', 'ADM1', TENANT_WIDE)).toEqual({
        exists: false,
      });
    });

    it('returns not-found when no admission number', async () => {
      withTenant('t1');
      expect(await service.checkStudent('u1', undefined, TENANT_WIDE)).toEqual({
        exists: false,
      });
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('matches by admission number (deleted_at null, tenant-scoped)', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue({ id: 'st1' });
      expect(await service.checkStudent('u1', 'ADM1', TENANT_WIDE)).toEqual({
        exists: true,
        id: 'st1',
      });
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', admission_number: 'ADM1', deleted_at: null },
        select: { id: true },
      });
    });

    it('returns not-found when no match', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      expect(await service.checkStudent('u1', 'ADM1', TENANT_WIDE)).toEqual({
        exists: false,
      });
    });

    it('INV-TENANCY-002 returns no identifying school-B student result', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockImplementation(async ({ where }) =>
        where.organization_id?.in?.includes('school-a')
          ? null
          : { id: 'student-school-b' },
      );

      expect(await service.checkStudent('u1', 'B-001', SCHOOL_A)).toEqual({
        exists: false,
      });
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          organization_id: { in: ['school-a'] },
          admission_number: 'B-001',
          deleted_at: null,
        },
        select: { id: true },
      });
    });
  });
});
