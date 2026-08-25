import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { MiscEnrollmentHistoryService } from './misc-enrollment-history.service';
import { MiscBatchOperationsService } from './misc-batch-operations.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscEnrollmentHistoryService', () => {
  let service: MiscEnrollmentHistoryService;
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked-target' }]),
    enrollment_history: {
      updateMany: jest.fn(),
      create: jest.fn(),
      // R77-03: the idempotency openOnClass check runs inside the tx.
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn(),
    },
  };
  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    enrollment_history: {
      updateMany: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscEnrollmentHistoryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscEnrollmentHistoryService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'school-a',
    });
    prisma.classes.findFirst.mockResolvedValue({
      id: 'c1',
      organization_id: 'school-a',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'registrar', organization_id: 'school-a' },
    ]);
    tx.$queryRaw.mockResolvedValue([{ id: 'locked-target' }]);
    tx.enrollment_history.findFirst.mockResolvedValue(null);
  });

  it('throws Forbidden when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(
      service.transfer('u1', {
        student_id: 's1',
        from_class_id: 'c1',
        to_class_id: 'c2',
        exit_reason: 'moved',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('404s transfer when student not in tenant', async () => {
    prisma.students.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.transfer('u1', {
        student_id: 's1',
        from_class_id: 'c1',
        to_class_id: 'c2',
        exit_reason: 'moved',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  // R48-01: the class FKs are client-supplied and enrollment_history has no DB
  // FK to classes, so a cross-tenant class must be rejected BEFORE the write.
  it('404s transfer when the target class is not in the tenant', async () => {
    prisma.classes.findFirst.mockResolvedValue(null);
    await expect(
      service.transfer('u1', {
        student_id: 's1',
        from_class_id: 'c1',
        to_class_id: 'foreign-class',
        exit_reason: 'moved',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(tx.enrollment_history.create).not.toHaveBeenCalled();
  });

  it('404s repeat when the class is not in the tenant', async () => {
    prisma.classes.findFirst.mockResolvedValue(null);
    await expect(
      service.repeat('u1', {
        student_id: 's1',
        class_id: 'foreign-class',
        exit_reason: 'retained',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(tx.enrollment_history.create).not.toHaveBeenCalled();
  });

  it('transfer closes old placement and opens a new one', async () => {
    tx.enrollment_history.create.mockResolvedValue({ id: 'eh2' });
    await service.transfer('u1', {
      student_id: 's1',
      from_class_id: 'c1',
      to_class_id: 'c2',
      exit_reason: 'moved',
    });
    expect(tx.enrollment_history.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ class_id: 'c1', exited_at: null }),
      }),
    );
    expect(tx.enrollment_history.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 't1',
          class_id: 'c2',
          transfer_from_class_id: 'c1',
        }),
      }),
    );
  });

  it('transfer uses the supplied transfer_date when present', async () => {
    tx.enrollment_history.create.mockResolvedValue({ id: 'eh3' });
    await service.transfer('u1', {
      student_id: 's1',
      from_class_id: 'c1',
      to_class_id: 'c2',
      exit_reason: 'moved',
      transfer_date: '2026-03-01',
    });
    const created = tx.enrollment_history.create.mock.calls[0][0].data;
    expect(created.enrolled_at).toBeInstanceOf(Date);
  });

  it('repeat closes the open placement then re-opens it as a repeat', async () => {
    tx.enrollment_history.create.mockResolvedValue({ id: 'rep1' });

    await service.repeat('u1', {
      student_id: 's1',
      class_id: 'c1',
      exit_reason: 'repeat year',
    });

    expect(tx.enrollment_history.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ class_id: 'c1', exited_at: null }),
      }),
    );
    expect(tx.enrollment_history.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 't1',
          class_id: 'c1',
          is_repeat: true,
        }),
      }),
    );
  });

  it('exit 404s when no open enrollment matched', async () => {
    tx.enrollment_history.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.exit('u1', {
        student_id: 's1',
        class_id: 'c1',
        exit_reason: 'grad',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('exit closes the open enrollment and reports the count', async () => {
    tx.enrollment_history.updateMany.mockResolvedValue({ count: 1 });

    const res = await service.exit('u1', {
      student_id: 's1',
      class_id: 'c1',
      exit_reason: 'grad',
      exit_date: '2026-12-01',
    });

    expect(res).toEqual({ success: true, exited: 1 });
    const data = tx.enrollment_history.updateMany.mock.calls[0][0].data;
    expect(data.exited_at).toBeInstanceOf(Date);
  });

  it('history is tenant-scoped', async () => {
    tx.enrollment_history.findMany.mockResolvedValue([]);
    await service.historyForStudent('u1', 's1');
    expect(tx.enrollment_history.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', student_id: 's1', deleted_at: null },
      }),
    );
  });

  it('historyForClass is tenant-scoped by class', async () => {
    tx.enrollment_history.findMany.mockResolvedValue([]);
    await service.historyForClass('u1', 'c1');
    expect(tx.enrollment_history.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', class_id: 'c1', deleted_at: null },
      }),
    );
  });

  it('currentForStudent returns the open placement for the tenant', async () => {
    tx.enrollment_history.findFirst.mockResolvedValue({ id: 'cur1' });
    const res = await service.currentForStudent('u1', 's1');
    expect(res).toEqual({ id: 'cur1' });
    expect(tx.enrollment_history.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          student_id: 's1',
          exited_at: null,
          deleted_at: null,
        },
      }),
    );
  });
});

describe('MiscBatchOperationsService', () => {
  let service: MiscBatchOperationsService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    batch_operations: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscBatchOperationsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscBatchOperationsService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  it('throws Forbidden when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.list('u1', {})).rejects.toThrow(ForbiddenException);
  });

  it('list scopes by tenant and applies type + status filters', async () => {
    prisma.batch_operations.findMany.mockResolvedValue([]);

    await service.list('u1', {
      type: 'enrollment',
      status: 'pending',
    } as never);

    expect(prisma.batch_operations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          operation_type: 'enrollment',
          status: 'pending',
        },
      }),
    );
  });

  it('list omits optional filters when not supplied', async () => {
    prisma.batch_operations.findMany.mockResolvedValue([]);

    await service.list('u1', {} as never);

    expect(prisma.batch_operations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 't1' } }),
    );
  });

  // F0955: creating a `pending` batch_operations row reported work as scheduled
  // that nothing in the repository ever claims. No queued success without a
  // runnable job — see misc-batch-operations.service.create.
  it('create refuses a records-less batch instead of banking a no-op row', async () => {
    await expect(
      service.create('u1', { type: 'enrollment' } as never),
    ).rejects.toBeInstanceOf(NotImplementedException);

    expect(prisma.batch_operations.create).not.toHaveBeenCalled();
  });

  it('create refuses a populated batch instead of reporting it queued', async () => {
    await expect(
      service.create('u1', {
        type: 'enrollment',
        records: [{ a: 1 }, { b: 2 }],
      }),
    ).rejects.toBeInstanceOf(NotImplementedException);

    expect(prisma.batch_operations.create).not.toHaveBeenCalled();
  });

  it('cancel 404s when not found', async () => {
    prisma.batch_operations.findFirst.mockResolvedValueOnce(null);
    await expect(service.cancel('u1', 'b1')).rejects.toThrow(NotFoundException);
  });

  it('cancel rejects completed operations', async () => {
    prisma.batch_operations.findFirst.mockResolvedValueOnce({
      id: 'b1',
      status: 'completed',
    });
    await expect(service.cancel('u1', 'b1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('cancel sets status=cancelled for pending operations', async () => {
    prisma.batch_operations.findFirst.mockResolvedValueOnce({
      id: 'b1',
      status: 'pending',
    });
    prisma.batch_operations.update.mockResolvedValue({
      id: 'b1',
      status: 'cancelled',
    });
    const res = await service.cancel('u1', 'b1');
    expect(res).toEqual({ id: 'b1', status: 'cancelled' });
    expect(prisma.batch_operations.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'b1' },
        data: expect.objectContaining({ status: 'cancelled' }),
      }),
    );
  });
});
