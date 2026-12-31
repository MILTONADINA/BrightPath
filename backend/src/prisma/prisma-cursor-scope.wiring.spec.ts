// API-PAGE-AC-002: the PrismaService the application injects resolves a caller
// cursor in scope. The Prisma client and driver are doubles; no database.
const mockFindMany = jest.fn().mockResolvedValue([{ id: 'leaked' }]);
const mockFindFirst = jest.fn().mockResolvedValue(null);

const mockAssessments = {
  findMany: jest.fn().mockResolvedValue([{ id: 'next' }]),
  findFirst: jest.fn(),
};

jest.mock('@prisma/client', () => ({
  PrismaClient: class {
    assessments = mockAssessments;
    dormitories = { findMany: mockFindMany, findFirst: mockFindFirst };
  },
}));
jest.mock('pg', () => ({
  Pool: class {
    on() {
      return this;
    }
  },
}));
jest.mock('@prisma/adapter-pg', () => ({ PrismaPg: class {} }));

import {
  callerCursor,
  createdAtCursorArgs,
  decodeCreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { PrismaService } from './prisma.service';

describe('PrismaService caller cursor scope wiring', () => {
  it('refuses a cursor outside the where without reading a page', async () => {
    const after = Buffer.from(
      JSON.stringify({ version: 2, id: 'foreign' }),
    ).toString('base64url');
    const rows = new PrismaService().dormitories.findMany({
      where: { tenant_id: 'tenant-a' },
      ...createdAtCursorArgs(decodeCreatedAtCursor(after)),
    });
    await expect(rows).rejects.toThrow('Invalid pagination cursor');
    expect(mockFindFirst).toHaveBeenCalledWith({
      where: { AND: [{ tenant_id: 'tenant-a' }, { id: 'foreign' }] },
      select: { id: true },
    });
    expect(mockFindMany).not.toHaveBeenCalled();
  });

  it('positions a list at its soft-deleted assessment cursor row', async () => {
    mockAssessments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'deleted' });
    const rows = await new PrismaService().assessments.findMany({
      where: { tenant_id: 'tenant-a' },
      ...createdAtCursorArgs(callerCursor('deleted')),
    });
    expect(rows).toEqual([{ id: 'next' }]);
    expect(mockAssessments.findFirst).toHaveBeenLastCalledWith({
      where: { AND: [{ tenant_id: 'tenant-a' }, { id: 'deleted' }] },
      select: { id: true },
    });
  });
});
