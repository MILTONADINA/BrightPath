import {
  childStudentIds,
  getReceiptScoped,
  resolveParentScope,
} from './financial-child-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('financial-child-scope.helper', () => {
  const mockPrisma = {
    $transaction: jest.fn((callback: (tx: unknown) => Promise<unknown>) =>
      callback(mockPrisma),
    ),
    $queryRaw: jest.fn().mockResolvedValue([
      {
        poisoned_invoice_relation: false,
        poisoned_payment_relation: false,
      },
    ]),
    payments: { findFirst: jest.fn() },
    student_guardians: { findMany: jest.fn() },
    students: { findMany: jest.fn() },
  } as unknown as PrismaService;

  beforeEach(() => {
    (mockPrisma.$transaction as jest.Mock).mockImplementation(
      (callback: (tx: unknown) => Promise<unknown>) => callback(mockPrisma),
    );
    (mockPrisma.$queryRaw as jest.Mock).mockResolvedValue([
      {
        poisoned_invoice_relation: false,
        poisoned_payment_relation: false,
      },
    ]);
    // Default: caller has no OWN student row (the parent case). Per-test
    // overrides supply a self row for the student case.
    (mockPrisma.students.findMany as jest.Mock).mockResolvedValue([]);
  });
  afterEach(() => jest.clearAllMocks());

  describe('childStudentIds', () => {
    it('maps linked student_guardians to student_ids, tenant-scoped (parent)', async () => {
      (mockPrisma.student_guardians.findMany as jest.Mock).mockResolvedValue([
        { student_id: 's1' },
        { student_id: 's2' },
      ]);

      const ids = await childStudentIds(mockPrisma, 't1', 'parent-1');

      expect(ids).toEqual(['s1', 's2']);
      expect(mockPrisma.student_guardians.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          guardians: { user_id: 'parent-1', tenant_id: 't1' },
        },
        select: { id: true, student_id: true },
        orderBy: { id: 'asc' },
        take: 100,
      });
    });

    it('INV-TRUTH-004 returns every linked child beyond the former cap', async () => {
      const rows = Array.from({ length: 101 }, (_, index) => ({
        id: `link-${String(index + 1).padStart(3, '0')}`,
        student_id: `child-${index + 1}`,
      }));
      (mockPrisma.student_guardians.findMany as jest.Mock).mockImplementation(
        async (args) => (args.cursor ? rows.slice(100) : rows.slice(0, 100)),
      );

      const ids = await childStudentIds(mockPrisma, 't1', 'parent-1');

      expect(ids).toHaveLength(101);
      expect(ids).toContain('child-101');
      expect(mockPrisma.student_guardians.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          cursor: { id: 'link-100' },
          skip: 1,
          take: 100,
        }),
      );
    });

    it('returns [] when a parent has no linked children and no own student row', async () => {
      (mockPrisma.student_guardians.findMany as jest.Mock).mockResolvedValue(
        [],
      );
      expect(await childStudentIds(mockPrisma, 't1', 'p')).toEqual([]);
    });

    // R63: a STUDENT is not their own guardian — their identity maps to a
    // students row via profile_id. Without unioning the self row the student's
    // own-fees read returned [] and the Flutter "Pay fees" flow was dead/empty.
    it('includes the caller OWN students.id (student self-scope), tenant-scoped', async () => {
      (mockPrisma.students.findMany as jest.Mock).mockResolvedValue([
        { id: 'me-stu' },
      ]);
      (mockPrisma.student_guardians.findMany as jest.Mock).mockResolvedValue(
        [],
      );

      const ids = await childStudentIds(mockPrisma, 't1', 'stu-user');

      expect(ids).toEqual(['me-stu']);
      expect(mockPrisma.students.findMany).toHaveBeenCalledWith({
        where: { profile_id: 'stu-user', tenant_id: 't1' },
        select: { id: true },
      });
    });

    it('unions own student row with guardian-linked children (de-duped)', async () => {
      (mockPrisma.students.findMany as jest.Mock).mockResolvedValue([
        { id: 'me-stu' },
      ]);
      (mockPrisma.student_guardians.findMany as jest.Mock).mockResolvedValue([
        { student_id: 'me-stu' }, // duplicate of the self row -> de-duped
        { student_id: 'sibling' },
      ]);

      const ids = await childStudentIds(mockPrisma, 't1', 'stu-user');

      expect(new Set(ids)).toEqual(new Set(['me-stu', 'sibling']));
      expect(ids).toHaveLength(2);
    });
  });

  describe('getReceiptScoped', () => {
    it('returns the payment unscoped for staff (no parentScopeUserId)', async () => {
      const pay = { id: 'pay-1', student_id: 'any' };
      (mockPrisma.payments.findFirst as jest.Mock).mockResolvedValue(pay);

      const result = await getReceiptScoped(mockPrisma, 't1', 'pay-1');

      expect(result).toEqual(pay);
      expect(mockPrisma.student_guardians.findMany).not.toHaveBeenCalled();
    });

    it('PII clamp: student projection is a narrow select (name only, no PII)', async () => {
      (mockPrisma.payments.findFirst as jest.Mock).mockResolvedValue({
        id: 'pay-1',
      });

      await getReceiptScoped(mockPrisma, 't1', 'pay-1');

      const arg = (mockPrisma.payments.findFirst as jest.Mock).mock.calls[0][0];
      const students = arg.include.students;
      // Receipt renders only the student name (parent/student-exposed read).
      expect(students.include).toBeUndefined();
      expect(students.select).toEqual({
        id: true,
        first_name: true,
        last_name: true,
        profiles: { select: { full_name: true } },
      });
      for (const banned of [
        'date_of_birth',
        'national_id',
        'guardian_name',
        'guardian_email',
        'guardian_phone',
      ]) {
        expect(students.select[banned]).toBeUndefined();
      }
    });

    it('returns the receipt when the payment student is the parent child', async () => {
      (mockPrisma.payments.findFirst as jest.Mock).mockResolvedValue({
        id: 'pay-1',
        student_id: 'my-child',
      });
      (mockPrisma.student_guardians.findMany as jest.Mock).mockResolvedValue([
        { student_id: 'my-child' },
      ]);

      const result = await getReceiptScoped(
        mockPrisma,
        't1',
        'pay-1',
        'parent',
      );

      expect(result).toEqual({ id: 'pay-1', student_id: 'my-child' });
    });

    it('returns null for a payment that is not the parents child (IDOR)', async () => {
      (mockPrisma.payments.findFirst as jest.Mock).mockResolvedValue({
        id: 'pay-1',
        student_id: 'someone-else',
      });
      (mockPrisma.student_guardians.findMany as jest.Mock).mockResolvedValue([
        { student_id: 'my-child' },
      ]);

      const result = await getReceiptScoped(
        mockPrisma,
        't1',
        'pay-1',
        'parent',
      );

      expect(result).toBeNull();
    });

    it('returns null (no oracle) when the payment is missing under parent scope', async () => {
      (mockPrisma.payments.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await getReceiptScoped(
        mockPrisma,
        't1',
        'pay-x',
        'parent',
      );

      expect(result).toBeNull();
      expect(mockPrisma.student_guardians.findMany).toHaveBeenCalledTimes(1);
    });

    it('returns null when the payment student_id is null under parent scope', async () => {
      (mockPrisma.payments.findFirst as jest.Mock).mockResolvedValue({
        id: 'pay-1',
        student_id: null,
      });
      (mockPrisma.student_guardians.findMany as jest.Mock).mockResolvedValue([
        { student_id: 'my-child' },
      ]);

      const result = await getReceiptScoped(
        mockPrisma,
        't1',
        'pay-1',
        'parent',
      );

      expect(result).toBeNull();
    });
  });

  describe('resolveParentScope', () => {
    const req = (roles: string[] | undefined, sub = 'u1') =>
      ({ user: { sub }, userRoles: roles }) as unknown as AuthenticatedRequest;

    it('returns undefined for a staff role (full tenant access)', () => {
      expect(resolveParentScope(req(['bursar']))).toBeUndefined();
      expect(resolveParentScope(req(['admin', 'parent']))).toBeUndefined();
    });

    // IDOR clamp: 'teacher'/'hod' are NOT financial staff. A staff member whose
    // own child is enrolled holds the role AND 'parent'/'student'; they must be
    // scoped to their own children, not granted tenant-wide financial reads.
    it('scopes a teacher-parent caller to own children (teacher is not staff)', () => {
      expect(resolveParentScope(req(['teacher', 'parent'], 'tp'))).toBe('tp');
      expect(resolveParentScope(req(['teacher'], 'tp'))).toBe('tp');
    });

    it('scopes a hod-parent/student caller to own children (hod is not staff)', () => {
      expect(resolveParentScope(req(['hod', 'student'], 'hp'))).toBe('hp');
      expect(resolveParentScope(req(['hod'], 'hp'))).toBe('hp');
    });

    it('returns the caller sub for a parent-only caller', () => {
      expect(resolveParentScope(req(['parent'], 'parent-7'))).toBe('parent-7');
    });

    it('returns the caller sub for a student-only caller', () => {
      expect(resolveParentScope(req(['student'], 'stu-9'))).toBe('stu-9');
    });

    it('treats a missing userRoles as non-staff (fails closed to own scope)', () => {
      expect(resolveParentScope(req(undefined, 'x'))).toBe('x');
    });
  });
});
