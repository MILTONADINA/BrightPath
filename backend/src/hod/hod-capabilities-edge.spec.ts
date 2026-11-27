import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('./hod-headship', () => ({
  findAuthorizedDepartmentIds: jest.fn(),
  findPrivilegedBootstrapDepartment: jest.fn(),
  resolveCallerStaffId: jest.fn(),
}));

import {
  findAuthorizedDepartmentIds,
  findPrivilegedBootstrapDepartment,
  resolveCallerStaffId,
} from './hod-headship';
import {
  findCallerHodDepartment,
  resolveHodCapabilities,
} from './hod-capabilities.helper';

const mockedAuthorized = jest.mocked(findAuthorizedDepartmentIds);
const mockedPrivileged = jest.mocked(findPrivilegedBootstrapDepartment);
const mockedStaff = jest.mocked(resolveCallerStaffId);

describe('HOD capability ambiguity edges', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedPrivileged.mockResolvedValue(null);
  });

  it('reports the exact departments that grant grade verification', async () => {
    mockedAuthorized.mockResolvedValue(['department-1', 'department-2']);
    await expect(
      resolveHodCapabilities({} as PrismaService, 'user-1', 'tenant-1', [
        { role: 'hod', organization_id: 'school-1' },
      ]),
    ).resolves.toEqual({
      verifyGrades: true,
      departmentIds: ['department-1', 'department-2'],
    });
  });

  it('rejects ambiguous direct headship instead of selecting an arbitrary department', async () => {
    mockedStaff.mockResolvedValue('staff-1');
    const prisma = {
      departments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'department-1' }, { id: 'department-2' }]),
      },
    } as unknown as PrismaService;
    await expect(
      findCallerHodDepartment(
        prisma,
        'user-1',
        'tenant-1',
        ['hod'],
        [{ role: 'hod', organization_id: 'school-1' }],
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(mockedAuthorized).not.toHaveBeenCalled();
  });

  it('rejects ambiguous delegated authority instead of selecting its first row', async () => {
    mockedStaff.mockResolvedValue(null);
    mockedAuthorized.mockResolvedValue(['department-1', 'department-2']);
    await expect(
      findCallerHodDepartment(
        {} as PrismaService,
        'user-1',
        'tenant-1',
        ['teacher'],
        [{ role: 'teacher', organization_id: 'school-1' }],
      ),
    ).rejects.toThrow('Multiple departments are available');
  });
});
