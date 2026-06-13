import { NotFoundException } from '@nestjs/common';
import { assertBorrowerInTenant, BorrowerClient } from './library.helpers';

describe('library.helpers — assertBorrowerInTenant (R9-05)', () => {
  function makeClient(): {
    client: BorrowerClient;
    studentsFindFirst: jest.Mock;
    staffFindFirst: jest.Mock;
  } {
    const studentsFindFirst = jest.fn();
    const staffFindFirst = jest.fn();
    const client = {
      students: { findFirst: studentsFindFirst },
      staff: { findFirst: staffFindFirst },
    } as unknown as BorrowerClient;
    return { client, studentsFindFirst, staffFindFirst };
  }

  it('resolves a student borrower against the students table, tenant-scoped', async () => {
    const { client, studentsFindFirst, staffFindFirst } = makeClient();
    studentsFindFirst.mockResolvedValue({ id: 's-1' });

    await expect(
      assertBorrowerInTenant(client, 's-1', 'tenant-1', 'student'),
    ).resolves.toBeUndefined();

    expect(studentsFindFirst).toHaveBeenCalledWith({
      where: { id: 's-1', tenant_id: 'tenant-1', deleted_at: null },
      select: { id: true },
    });
    expect(staffFindFirst).not.toHaveBeenCalled();
  });

  it('resolves a staff borrower against the staff table, tenant-scoped', async () => {
    const { client, studentsFindFirst, staffFindFirst } = makeClient();
    staffFindFirst.mockResolvedValue({ id: 'st-1' });

    await expect(
      assertBorrowerInTenant(client, 'st-1', 'tenant-1', 'staff'),
    ).resolves.toBeUndefined();

    expect(staffFindFirst).toHaveBeenCalledWith({
      where: { id: 'st-1', tenant_id: 'tenant-1', deleted_at: null },
      select: { id: true },
    });
    expect(studentsFindFirst).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when the student borrower is foreign/missing', async () => {
    const { client, studentsFindFirst } = makeClient();
    studentsFindFirst.mockResolvedValue(null);

    await expect(
      assertBorrowerInTenant(client, 'foreign', 'tenant-1', 'student'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws NotFoundException when the staff borrower is foreign/missing', async () => {
    const { client, staffFindFirst } = makeClient();
    staffFindFirst.mockResolvedValue(null);

    await expect(
      assertBorrowerInTenant(client, 'foreign', 'tenant-1', 'staff'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
