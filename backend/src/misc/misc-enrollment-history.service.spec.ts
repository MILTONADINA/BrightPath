import { Test, TestingModule } from '@nestjs/testing';
import { MiscEnrollmentHistoryService } from './misc-enrollment-history.service';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';

/**
 * The R77-03 double-click short-circuits (`if (dup) return dup`) inside
 * transfer() and repeat() are the untested half of this service. They matter
 * because enrollment_history has no unique constraint on
 * (student_id, class_id, exited_at IS NULL): a re-submitted transfer/repeat that
 * skipped the check opens a SECOND open placement, and every roster, attendance
 * and promotion query that reads `exited_at: null` then sees the same student in
 * two live placements at once.
 *
 * Broader transfer/repeat/exit/history behaviour is covered in
 * misc-enrollment.service.spec.ts; this file pins the idempotency contract.
 */
describe('MiscEnrollmentHistoryService (idempotency short-circuits)', () => {
  const NOW = new Date('2026-05-04T08:00:00.000Z');

  type EhRow = {
    id: string;
    tenant_id: string;
    student_id: string;
    class_id: string;
    enrolled_at: Date;
    exited_at: Date | null;
    is_repeat: boolean;
    is_transfer: boolean;
    exit_reason: string | null;
    transfer_from_class_id: string | null;
    deleted_at: Date | null;
  };
  type WriteArgs = {
    where: Record<string, unknown>;
    data: Record<string, unknown>;
  };
  type ReadArgs = {
    where: Record<string, unknown>;
    select?: Record<string, unknown>;
    orderBy?: Record<string, unknown>;
  };

  const row = (over: Partial<EhRow>): EhRow => ({
    id: 'eh-existing',
    tenant_id: 't1',
    student_id: 's1',
    class_id: 'c2',
    enrolled_at: NOW,
    exited_at: null,
    is_repeat: false,
    is_transfer: false,
    exit_reason: null,
    transfer_from_class_id: null,
    deleted_at: null,
    ...over,
  });

  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked-target' }]),
    enrollment_history: {
      updateMany: jest.fn<(a: WriteArgs) => Promise<{ count: number }>>(),
      create:
        jest.fn<(a: { data: Record<string, unknown> }) => Promise<EhRow>>(),
      findFirst: jest.fn<(a: ReadArgs) => Promise<EhRow | null>>(),
    },
  };

  const prisma = {
    profiles: {
      findUnique:
        jest.fn<(a: ReadArgs) => Promise<{ tenant_id: string } | null>>(),
    },
    students: {
      findFirst:
        jest.fn<
          (
            a: ReadArgs,
          ) => Promise<{ id: string; organization_id: string } | null>
        >(),
    },
    classes: {
      findFirst:
        jest.fn<
          (
            a: ReadArgs,
          ) => Promise<{ id: string; organization_id: string } | null>
        >(),
    },
    user_roles: { findMany: jest.fn() },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };

  let service: MiscEnrollmentHistoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscEnrollmentHistoryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscEnrollmentHistoryService);

    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(NOW);
    // Happy-path preconditions; each test overrides only what it exercises.
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'school-a',
    });
    prisma.classes.findFirst.mockResolvedValue({
      id: 'class-in-tenant',
      organization_id: 'school-a',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'registrar', organization_id: 'school-a' },
    ]);
    tx.enrollment_history.updateMany.mockResolvedValue({ count: 1 });
    tx.enrollment_history.create.mockResolvedValue(row({ id: 'eh-created' }));
    tx.enrollment_history.findFirst.mockResolvedValue(null);
    tx.$queryRaw.mockResolvedValue([{ id: 'locked-target' }]);
  });

  afterEach(() => jest.useRealTimers());

  const transferDto = {
    student_id: 's1',
    from_class_id: 'c1',
    to_class_id: 'c2',
    exit_reason: 'moved to the afternoon stream',
  };
  const repeatDto = {
    student_id: 's1',
    class_id: 'c1',
    exit_reason: 'retained for the year',
  };

  describe('transfer', () => {
    it('returns the existing open placement and opens no second one on a re-submit', async () => {
      const existing = row({ id: 'eh-open-on-target', is_transfer: true });
      tx.enrollment_history.findFirst.mockResolvedValue(existing);

      const result = await service.transfer('u1', transferDto);

      // The caller gets the placement that already exists, not a duplicate.
      expect(result).toEqual(existing);
      expect(tx.enrollment_history.create).not.toHaveBeenCalled();
    });

    it('still closes the source placement when it short-circuits', async () => {
      // The first click already closed c1 and opened c2. The second click must
      // not resurrect the c1 placement, or the student shows on two rosters.
      tx.enrollment_history.findFirst.mockResolvedValue(row({ id: 'eh-open' }));

      await service.transfer('u1', transferDto);

      expect(tx.enrollment_history.updateMany).toHaveBeenCalledTimes(1);
      const args = tx.enrollment_history.updateMany.mock.calls[0][0];
      expect(args.where).toEqual({
        tenant_id: 't1',
        student_id: 's1',
        class_id: 'c1',
        exited_at: null,
        deleted_at: null,
      });
      expect(args.data).toMatchObject({ is_transfer: true, exited_at: NOW });
    });

    it('scopes the duplicate lookup to the tenant, student and TARGET class', async () => {
      // Without tenant_id here the dedupe could hand back another tenant's
      // placement row; without exited_at/deleted_at it would match a closed or
      // soft-deleted placement and wrongly suppress a legitimate transfer.
      await service.transfer('u1', transferDto);

      expect(tx.enrollment_history.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          student_id: 's1',
          class_id: 'c2',
          exited_at: null,
          deleted_at: null,
        },
      });
    });

    it('does not narrow the transfer dedupe to repeat rows', async () => {
      // to_class_id != from_class_id, so ANY open placement on the target is a
      // duplicate. An is_repeat filter here would let a double click open a
      // second ordinary placement.
      await service.transfer('u1', transferDto);

      const where = tx.enrollment_history.findFirst.mock.calls[0][0].where;
      expect(where).not.toHaveProperty('is_repeat');
    });

    it('creates the target placement when no open one exists', async () => {
      tx.enrollment_history.findFirst.mockResolvedValue(null);

      const result = await service.transfer('u1', {
        ...transferDto,
        transfer_date: '2026-03-01',
      });

      expect(result).toEqual(row({ id: 'eh-created' }));
      expect(tx.enrollment_history.create).toHaveBeenCalledTimes(1);
      expect(tx.enrollment_history.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: 't1',
        student_id: 's1',
        class_id: 'c2',
        is_transfer: true,
        transfer_from_class_id: 'c1',
        // A backdated transfer must be stamped on the supplied date, not today,
        // or the old/new roster boundary lands on the wrong day.
        enrolled_at: new Date('2026-03-01'),
      });
    });

    it('validates the target class against the caller tenant before writing', async () => {
      // classes has no DB FK from enrollment_history and Prisma bypasses RLS, so
      // an unscoped lookup would let a placement point at a foreign tenant class.
      await service.transfer('u1', transferDto);

      expect(prisma.classes.findFirst).toHaveBeenCalledWith({
        where: { id: 'c2', tenant_id: 't1' },
        select: { id: true, organization_id: true },
      });
    });

    it('rejects a class outside the organization of the same registrar role row', async () => {
      prisma.classes.findFirst.mockImplementation(async ({ where }) => ({
        id: where.id as string,
        organization_id: where.id === 'c2' ? 'school-b' : 'school-a',
      }));

      await expect(service.transfer('u1', transferDto)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(tx.enrollment_history.updateMany).not.toHaveBeenCalled();
    });

    it('does not let an unrelated teacher row donate its school to an admin write', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-b' },
      ]);
      prisma.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'school-b',
      });
      prisma.classes.findFirst.mockResolvedValue({
        id: 'class-in-tenant',
        organization_id: 'school-b',
      });

      await expect(service.transfer('u1', transferDto)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(tx.enrollment_history.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a cross-school placement even for a tenant-wide registrar', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'registrar', organization_id: null },
      ]);
      prisma.classes.findFirst.mockImplementation(async ({ where }) => ({
        id: where.id as string,
        organization_id: where.id === 'c2' ? 'school-b' : 'school-a',
      }));

      await expect(service.transfer('u1', transferDto)).rejects.toThrow(
        'cannot cross school boundaries',
      );
      expect(tx.enrollment_history.updateMany).not.toHaveBeenCalled();
    });

    it('preserves a tenant-wide registrar grant for same-school targets', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'registrar', organization_id: null },
      ]);
      prisma.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'school-b',
      });
      prisma.classes.findFirst.mockResolvedValue({
        id: 'class-in-tenant',
        organization_id: 'school-b',
      });

      await expect(service.transfer('u1', transferDto)).resolves.toBeDefined();
      expect(tx.enrollment_history.updateMany).toHaveBeenCalled();
    });

    it('locks the student and every class at the authorized organization before writing', async () => {
      await service.transfer('u1', transferDto);

      expect(tx.$queryRaw).toHaveBeenCalledTimes(3);
      const locks = tx.$queryRaw.mock.calls.map(([sql]) => ({
        text: sql.strings.join(''),
        values: sql.values,
      }));
      expect(locks[0].text).toContain('s.organization_id =');
      expect(locks[0].values).toContain('school-a');
      expect(
        locks
          .slice(1)
          .every((lock) => lock.text.includes('c.organization_id =')),
      ).toBe(true);
    });
  });

  describe('repeat', () => {
    it('returns the existing repeat row and neither closes nor recreates it', async () => {
      const existing = row({
        id: 'eh-repeat-open',
        class_id: 'c1',
        is_repeat: true,
      });
      tx.enrollment_history.findFirst.mockResolvedValue(existing);

      const result = await service.repeat('u1', repeatDto);

      expect(result).toEqual(existing);
      // Target == source, so a close-then-create on the second click would exit
      // the repeat placement it had just opened and churn a new row each time.
      expect(tx.enrollment_history.updateMany).not.toHaveBeenCalled();
      expect(tx.enrollment_history.create).not.toHaveBeenCalled();
    });

    it('checks for the duplicate BEFORE closing the open placement', async () => {
      // Ordering is load-bearing: updateMany clears exited_at IS NULL, so a
      // dedupe running after it can never find the row and never dedupes.
      await service.repeat('u1', repeatDto);

      expect(
        tx.enrollment_history.findFirst.mock.invocationCallOrder[0],
      ).toBeLessThan(
        tx.enrollment_history.updateMany.mock.invocationCallOrder[0],
      );
    });

    it('narrows the repeat dedupe to prior repeat rows in the caller tenant', async () => {
      // The student's ordinary open placement on this class must NOT count as a
      // duplicate, otherwise the first legitimate repeat is silently a no-op.
      await service.repeat('u1', repeatDto);

      expect(tx.enrollment_history.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          student_id: 's1',
          class_id: 'c1',
          exited_at: null,
          deleted_at: null,
          is_repeat: true,
        },
      });
    });

    it('closes then re-opens the placement as a repeat when no repeat row exists', async () => {
      tx.enrollment_history.findFirst.mockResolvedValue(null);

      const result = await service.repeat('u1', repeatDto);

      expect(result).toEqual(row({ id: 'eh-created' }));
      expect(tx.enrollment_history.updateMany.mock.calls[0][0].data).toEqual({
        exited_at: NOW,
        exit_reason: 'retained for the year',
        updated_at: NOW,
      });
      expect(tx.enrollment_history.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: 't1',
        class_id: 'c1',
        is_repeat: true,
        enrolled_at: NOW,
      });
    });
  });

  describe('organization-scoped reads', () => {
    it('rejects school-B student history for a school-A registrar', async () => {
      prisma.students.findFirst.mockResolvedValue({
        id: 's-b',
        organization_id: 'school-b',
      });

      await expect(
        service.historyForStudent('u1', 's-b'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects school-B class history for a school-A registrar', async () => {
      prisma.classes.findFirst.mockResolvedValue({
        id: 'c-b',
        organization_id: 'school-b',
      });

      await expect(service.historyForClass('u1', 'c-b')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
