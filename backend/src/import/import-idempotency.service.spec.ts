import { ImportIdempotencyService } from './import-idempotency.service';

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
      expect(await service.checkStaff('u1', 'a@b.c', 'E1')).toEqual({
        exists: false,
      });
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    });

    it('matches by employee number (deleted_at null, tenant-scoped)', async () => {
      withTenant('t1');
      prisma.staff.findFirst.mockResolvedValue({ id: 's1' });
      expect(await service.checkStaff('u1', 'a@b.c', 'E1')).toEqual({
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
      expect(await service.checkStaff('u1', 'a@b.c', 'E1')).toEqual({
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
      expect(await service.checkStaff('u1', 'a@b.c')).toEqual({
        exists: false,
      });
    });

    it('skips staff lookup when only email given', async () => {
      withTenant('t1');
      prisma.profiles.findFirst.mockResolvedValue(null);
      await service.checkStaff('u1', 'a@b.c');
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('checkStudent', () => {
    it('returns not-found when no tenant', async () => {
      withTenant(null);
      expect(await service.checkStudent('u1', 'ADM1')).toEqual({
        exists: false,
      });
    });

    it('returns not-found when no admission number', async () => {
      withTenant('t1');
      expect(await service.checkStudent('u1', undefined)).toEqual({
        exists: false,
      });
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('matches by admission number (deleted_at null, tenant-scoped)', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue({ id: 'st1' });
      expect(await service.checkStudent('u1', 'ADM1')).toEqual({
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
      expect(await service.checkStudent('u1', 'ADM1')).toEqual({
        exists: false,
      });
    });
  });
});
