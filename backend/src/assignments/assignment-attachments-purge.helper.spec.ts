import { InternalServerErrorException, Logger } from '@nestjs/common';
import { purgeAssignmentAttachments } from './assignment-attachments-purge.helper';
import { ATTACHMENT_PURGE_FAILED_MARKER } from './assignment-file-object-delete.helper';

describe('purgeAssignmentAttachments', () => {
  const TENANT = 'tenant-1';
  const ASSIGNMENT = 'a-1';
  const FILES = [
    { id: 'file-1', file_path: 'tenant-1/assignments/a-1/brief.pdf' },
    { id: 'file-2', file_path: 'tenant-1/assignments/a-1/rubric.pdf' },
  ];

  let findMany: jest.Mock;
  let deleteMany: jest.Mock;
  let fileRecords: { updateMany: jest.Mock; findFirst: jest.Mock };
  let remove: jest.Mock;
  let from: jest.Mock;
  let logger: Logger;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    findMany = jest.fn().mockResolvedValue(FILES);
    deleteMany = jest.fn().mockResolvedValue({ count: FILES.length });
    // INV-STORAGE-006: no canonical record claims these legacy-shape keys.
    fileRecords = {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findFirst: jest.fn().mockResolvedValue(null),
    };
    remove = jest.fn().mockResolvedValue({ error: null });
    from = jest.fn().mockReturnValue({ remove });
    logger = new Logger('test');
    errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    jest.spyOn(logger, 'log').mockImplementation(() => undefined);
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  const run = () =>
    purgeAssignmentAttachments({
      prisma: {
        assignment_files: { findMany, deleteMany },
        file_records: fileRecords,
      } as any,
      client: { storage: { from } },
      logger,
      assignmentId: ASSIGNMENT,
      tenantId: TENANT,
    });

  it('reads, purges and deletes strictly scoped to the assignment and tenant', async () => {
    await expect(run()).resolves.toBe(2);

    expect(findMany).toHaveBeenCalledWith({
      where: { assignment_id: ASSIGNMENT, tenant_id: TENANT },
      select: { id: true, file_path: true },
    });
    expect(from).toHaveBeenCalledWith('uploads');
    expect(remove).toHaveBeenNthCalledWith(1, [FILES[0].file_path]);
    expect(remove).toHaveBeenNthCalledWith(2, [FILES[1].file_path]);
    expect(deleteMany).toHaveBeenCalledWith({
      where: { assignment_id: ASSIGNMENT, tenant_id: TENANT },
    });
  });

  it('purges the bytes before the rows so no object is ever left unreferenced', async () => {
    await run();

    expect(deleteMany.mock.invocationCallOrder[0]).toBeGreaterThan(
      remove.mock.invocationCallOrder[1],
    );
  });

  it('fails closed on a resolved { error }, keeping the rows for a retry', async () => {
    remove.mockResolvedValueOnce({ error: { message: 'bucket unavailable' } });

    await expect(run()).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(deleteMany).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining(ATTACHMENT_PURGE_FAILED_MARKER),
    );
  });

  it('INV-STORAGE-006: never purges a foreign key; it keeps those bytes and still purges the legacy objects', async () => {
    findMany.mockResolvedValue([
      { id: 'file-x', file_path: 'tenant-2/assignments/a-1/victim.pdf' },
      ...FILES,
    ]);
    const warn = jest.spyOn(logger, 'warn');

    await expect(run()).resolves.toBe(2);
    expect(remove).toHaveBeenCalledTimes(2);
    expect(remove).not.toHaveBeenCalledWith([
      'tenant-2/assignments/a-1/victim.pdf',
    ]);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('ATTACHMENT_BYTES_KEPT'),
    );
    // Exactly the two legacy objects were removed, in order — nothing else.
    expect(remove.mock.calls).toEqual([
      [[FILES[0].file_path]],
      [[FILES[1].file_path]],
    ]);
    // Even the foreign key's retire attempt is pinned to THIS tenant and THIS
    // assignment's binding, so it can only ever match this tenant's own record.
    const retires = fileRecords.updateMany.mock.calls.map(
      ([arg]) => (arg as { where: Record<string, unknown> }).where,
    );
    expect(retires).toHaveLength(3);
    for (const where of retires) {
      expect(where).toMatchObject({
        tenant_id: TENANT,
        deleted_at: null,
        OR: [{ entity_type: 'assignment', entity_id: ASSIGNMENT }],
      });
    }
    // The assignment's rows go in one tenant+assignment-scoped delete.
    expect(deleteMany).toHaveBeenCalledTimes(1);
    expect(deleteMany).toHaveBeenCalledWith({
      where: { assignment_id: ASSIGNMENT, tenant_id: TENANT },
    });
  });

  it('INV-STORAGE-006: retires a bound canonical record in the delete transaction instead of purging its bytes', async () => {
    findMany.mockResolvedValue([
      { id: 'file-c', file_path: 'tenant-1/assignment/2026/canonical.pdf' },
    ]);
    fileRecords.updateMany.mockResolvedValue({ count: 1 });

    await run();

    expect(fileRecords.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        path: 'tenant-1/assignment/2026/canonical.pdf',
        deleted_at: null,
        OR: [{ entity_type: 'assignment', entity_id: ASSIGNMENT }],
      },
      data: { deleted_at: expect.any(Date) },
    });
    expect(remove).not.toHaveBeenCalled();
    expect(deleteMany).toHaveBeenCalledTimes(1);
  });

  it('is a no-op against storage when the assignment has no attachments', async () => {
    findMany.mockResolvedValue([]);
    deleteMany.mockResolvedValue({ count: 0 });

    await expect(run()).resolves.toBe(0);
    expect(remove).not.toHaveBeenCalled();
    expect(deleteMany).toHaveBeenCalled();
  });

  it('REGRESSION: refuses a pathological attachment count instead of blowing the transaction budget', async () => {
    // The purge runs inside the assignment's row lock. An unbounded run of
    // storage round-trips would exceed the interactive-transaction budget and
    // roll the delete back AFTER destroying some objects.
    const many = Array.from({ length: 101 }, (_, i) => ({
      id: `f${i}`,
      file_path: `tenant-1/f${i}.pdf`,
    }));
    const prisma = {
      assignment_files: {
        findMany: jest.fn().mockResolvedValue(many),
        deleteMany: jest.fn(),
      },
    } as never;
    const client = {
      storage: { from: () => ({ remove: jest.fn() }) },
    } as never;

    await expect(
      purgeAssignmentAttachments({
        prisma,
        client,
        logger: { warn: jest.fn(), error: jest.fn() } as never,
        assignmentId: 'a1',
        tenantId: 'tenant-1',
      }),
    ).rejects.toThrow(/more than the 100 that can be purged/);
  });
});
