import { ImportDedupService } from './import-dedup.service';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] } as const;
const SCHOOL_A = {
  tenantWide: false,
  organizationIds: ['school-a'],
} as const;

type PrismaMock = {
  profiles: { findUnique: jest.Mock; findFirst: jest.Mock };
  students: { findFirst: jest.Mock; findMany: jest.Mock };
  guardians: { findFirst: jest.Mock };
};

describe('ImportDedupService', () => {
  let service: ImportDedupService;
  let prisma: PrismaMock;

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
      students: { findFirst: jest.fn(), findMany: jest.fn() },
      guardians: { findFirst: jest.fn() },
    };
    service = new ImportDedupService(prisma as never);
  });

  const withTenant = (t: string | null) =>
    prisma.profiles.findUnique.mockResolvedValue(t ? { tenant_id: t } : null);
  const CREATE = { action: 'create', confidence: 'high' };

  describe('dedupStaff', () => {
    it('creates when no tenant', async () => {
      withTenant(null);
      expect(
        await service.dedupStaff('u1', { email: 'a@b.c' }, TENANT_WIDE),
      ).toEqual(CREATE);
    });

    it('creates when email missing', async () => {
      withTenant('t1');
      expect(
        await service.dedupStaff('u1', { email: '' }, TENANT_WIDE),
      ).toEqual(CREATE);
    });

    it('updates on case-insensitive email match', async () => {
      withTenant('t1');
      prisma.profiles.findFirst.mockResolvedValue({ id: 'p1' });
      expect(
        await service.dedupStaff('u1', { email: 'a@b.c' }, TENANT_WIDE),
      ).toEqual({
        action: 'update',
        matchedId: 'p1',
        matchReason: 'email',
        confidence: 'high',
      });
      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          email: { equals: 'a@b.c', mode: 'insensitive' },
        },
        select: { id: true },
      });
    });

    it('creates when no email match', async () => {
      withTenant('t1');
      prisma.profiles.findFirst.mockResolvedValue(null);
      expect(
        await service.dedupStaff('u1', { email: 'a@b.c' }, TENANT_WIDE),
      ).toEqual(CREATE);
    });

    it('INV-TENANCY-002 hides a school-B email collision from school A', async () => {
      withTenant('t1');
      prisma.profiles.findFirst.mockImplementation(async ({ where }) =>
        where.organization_id?.in?.includes('school-a')
          ? null
          : { id: 'profile-school-b' },
      );

      expect(
        await service.dedupStaff('u1', { email: 'b@school.test' }, SCHOOL_A),
      ).toEqual(CREATE);
      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          organization_id: { in: ['school-a'] },
          email: { equals: 'b@school.test', mode: 'insensitive' },
        },
        select: { id: true },
      });
    });

    it('preserves a same-school email update for a school-scoped importer', async () => {
      withTenant('t1');
      prisma.profiles.findFirst.mockImplementation(async ({ where }) =>
        where.organization_id?.in?.includes('school-a')
          ? { id: 'profile-school-a' }
          : null,
      );

      expect(
        await service.dedupStaff('u1', { email: 'a@school.test' }, SCHOOL_A),
      ).toEqual({
        action: 'update',
        matchedId: 'profile-school-a',
        matchReason: 'email',
        confidence: 'high',
      });
    });
  });

  describe('dedupStudent', () => {
    it('creates when no tenant', async () => {
      withTenant(null);
      expect(
        await service.dedupStudent(
          'u1',
          { admissionNumber: 'A1' },
          TENANT_WIDE,
        ),
      ).toEqual(CREATE);
    });

    it('updates on admission-number match (deleted_at null)', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue({ id: 'st1' });
      expect(
        await service.dedupStudent(
          'u1',
          { admissionNumber: 'A1' },
          TENANT_WIDE,
        ),
      ).toEqual({
        action: 'update',
        matchedId: 'st1',
        matchReason: 'admission_number',
        confidence: 'high',
      });
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', admission_number: 'A1', deleted_at: null },
        select: { id: true },
      });
    });

    it('INV-TENANCY-002 does not reveal a school-B admission collision', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockImplementation(async ({ where }) =>
        where.organization_id?.in?.includes('school-a')
          ? null
          : { id: 'student-school-b' },
      );

      expect(
        await service.dedupStudent(
          'u1',
          { admissionNumber: 'B-001' },
          SCHOOL_A,
        ),
      ).toEqual(CREATE);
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

    it('flags soft match on name + DOB (skip, medium)', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.students.findMany.mockResolvedValue([
        { id: 'st2', first_name: 'Jane', middle_name: null, last_name: 'Doe' },
      ]);
      expect(
        await service.dedupStudent(
          'u1',
          {
            admissionNumber: 'A1',
            fullName: '  Jane   Doe ',
            dateOfBirth: '2010-01-01',
          },
          TENANT_WIDE,
        ),
      ).toEqual({
        action: 'skip',
        matchedId: 'st2',
        matchReason: 'full_name+date_of_birth',
        confidence: 'medium',
      });
    });

    it('creates when soft candidates do not match name', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.students.findMany.mockResolvedValue([
        {
          id: 'st2',
          first_name: 'John',
          middle_name: null,
          last_name: 'Smith',
        },
      ]);
      expect(
        await service.dedupStudent(
          'u1',
          {
            admissionNumber: 'A1',
            fullName: 'Jane Doe',
            dateOfBirth: '2010-01-01',
          },
          TENANT_WIDE,
        ),
      ).toEqual(CREATE);
    });

    it('INV-TRUTH-004 exhausts DOB pages before normalized-name matching', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      const firstPage = Array.from({ length: 1000 }, (_, index) => ({
        id: `other-${index}`,
        first_name: 'Other',
        middle_name: null,
        last_name: 'Student',
      }));
      prisma.students.findMany.mockImplementation(async (args) => {
        if (args.orderBy?.id !== 'asc') return firstPage;
        return args.cursor
          ? [
              {
                id: 'match-after-cap',
                first_name: 'Jane',
                middle_name: null,
                last_name: 'Doe',
              },
            ]
          : firstPage;
      });

      const result = await service.dedupStudent(
        'u1',
        {
          fullName: 'Jane Doe',
          dateOfBirth: '2010-01-01',
        },
        SCHOOL_A,
      );

      expect(result).toEqual({
        action: 'skip',
        matchedId: 'match-after-cap',
        matchReason: 'full_name+date_of_birth',
        confidence: 'medium',
      });
      expect(prisma.students.findMany).toHaveBeenCalledTimes(2);
      for (const [args] of prisma.students.findMany.mock.calls) {
        expect(args.where).toMatchObject({
          tenant_id: 't1',
          organization_id: { in: ['school-a'] },
          deleted_at: null,
        });
      }
    });

    it('creates when DOB is invalid', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      expect(
        await service.dedupStudent(
          'u1',
          {
            admissionNumber: 'A1',
            fullName: 'Jane Doe',
            dateOfBirth: 'not-a-date',
          },
          TENANT_WIDE,
        ),
      ).toEqual(CREATE);
      expect(prisma.students.findMany).not.toHaveBeenCalled();
    });

    it('creates when no soft signals provided', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      expect(
        await service.dedupStudent(
          'u1',
          { admissionNumber: 'A1' },
          TENANT_WIDE,
        ),
      ).toEqual(CREATE);
    });

    it('skips exact lookup when admission number is empty', async () => {
      withTenant('t1');
      prisma.students.findMany.mockResolvedValue([]);
      expect(
        await service.dedupStudent(
          'u1',
          {
            admissionNumber: '',
            fullName: 'Jane Doe',
            dateOfBirth: '2010-01-01',
          },
          TENANT_WIDE,
        ),
      ).toEqual(CREATE);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
      expect(prisma.students.findMany).toHaveBeenCalled();
    });
  });

  describe('dedupGuardian', () => {
    it('creates when no tenant', async () => {
      withTenant(null);
      expect(
        await service.dedupGuardian('u1', { email: 'g@b.c' }, TENANT_WIDE),
      ).toEqual(CREATE);
    });

    it('creates when neither email nor phone', async () => {
      withTenant('t1');
      expect(await service.dedupGuardian('u1', {}, TENANT_WIDE)).toEqual(
        CREATE,
      );
    });

    it('updates on email match', async () => {
      withTenant('t1');
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' });
      expect(
        await service.dedupGuardian('u1', { email: 'g@b.c' }, TENANT_WIDE),
      ).toEqual({
        action: 'update',
        matchedId: 'g1',
        matchReason: 'email',
        confidence: 'high',
      });
    });

    it('falls back to phone (primary/secondary) when no email match', async () => {
      withTenant('t1');
      prisma.guardians.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'g2' });
      expect(
        await service.dedupGuardian(
          'u1',
          { email: 'g@b.c', phone: '+254700' },
          TENANT_WIDE,
        ),
      ).toEqual({
        action: 'update',
        matchedId: 'g2',
        matchReason: 'phone',
        confidence: 'high',
      });
      expect(prisma.guardians.findFirst).toHaveBeenLastCalledWith({
        where: {
          tenant_id: 't1',
          OR: [{ phone_primary: '+254700' }, { phone_secondary: '+254700' }],
        },
        select: { id: true },
      });
    });

    it('matches by phone only when no email supplied', async () => {
      withTenant('t1');
      prisma.guardians.findFirst.mockResolvedValue(null);
      expect(
        await service.dedupGuardian('u1', { phone: '+254700' }, TENANT_WIDE),
      ).toEqual(CREATE);
      expect(prisma.guardians.findFirst).toHaveBeenCalledTimes(1);
    });

    it('derives guardian update authority from covered student links', async () => {
      withTenant('t1');
      prisma.guardians.findFirst.mockImplementation(async ({ where }) =>
        JSON.stringify(where).includes('school-a')
          ? null
          : { id: 'guardian-school-b' },
      );

      expect(
        await service.dedupGuardian(
          'u1',
          { email: 'guardian-b@school.test' },
          SCHOOL_A,
        ),
      ).toEqual(CREATE);
      expect(prisma.guardians.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          AND: [
            {
              student_guardians: {
                some: {
                  tenant_id: 't1',
                  students: {
                    tenant_id: 't1',
                    organization_id: { in: ['school-a'] },
                    deleted_at: null,
                  },
                },
              },
            },
            {
              student_guardians: {
                none: {
                  OR: [
                    { tenant_id: { not: 't1' } },
                    { students: { tenant_id: { not: 't1' } } },
                    {
                      students: {
                        organization_id: { notIn: ['school-a'] },
                      },
                    },
                  ],
                },
              },
            },
          ],
          email: {
            equals: 'guardian-b@school.test',
            mode: 'insensitive',
          },
        },
        select: { id: true },
      });
    });

    it('preserves guardian reuse when every linked school is covered', async () => {
      withTenant('t1');
      prisma.guardians.findFirst.mockImplementation(async ({ where }) => {
        const serialized = JSON.stringify(where);
        return serialized.includes('"some"') && serialized.includes('school-a')
          ? { id: 'guardian-school-a' }
          : null;
      });

      expect(
        await service.dedupGuardian(
          'u1',
          { email: 'guardian-a@school.test' },
          SCHOOL_A,
        ),
      ).toEqual({
        action: 'update',
        matchedId: 'guardian-school-a',
        matchReason: 'email',
        confidence: 'high',
      });
    });

    it('fails closed when the route organization scope is absent', async () => {
      withTenant('t1');
      await expect(
        service.dedupGuardian('u1', { email: 'g@b.c' }, undefined),
      ).rejects.toThrow('Import organization scope is required');
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });
  });
});
