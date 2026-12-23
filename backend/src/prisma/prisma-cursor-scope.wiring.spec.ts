// API-PAGE-AC-002: the PrismaService the application injects resolves a caller
// cursor in scope. The Prisma client and driver are doubles; no database.
const mockFindMany = jest.fn().mockResolvedValue([{ id: 'leaked' }]);
const mockFindFirst = jest.fn().mockResolvedValue(null);

jest.mock('@prisma/client', () => ({
  PrismaClient: class {
    assessments = {};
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
  createdAtCursorArgs,
  decodeCreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { PrismaService } from './prisma.service';

describe('PrismaService caller cursor scope wiring', () => {
  it('answers a cursor outside the where with no rows', async () => {
    const after = Buffer.from(
      JSON.stringify({ version: 2, id: 'foreign' }),
    ).toString('base64url');
    const rows = await new PrismaService().dormitories.findMany({
      where: { tenant_id: 'tenant-a' },
      ...createdAtCursorArgs(decodeCreatedAtCursor(after)),
    });
    expect(rows).toEqual([]);
    expect(mockFindFirst).toHaveBeenCalledWith({
      where: { AND: [{ tenant_id: 'tenant-a' }, { id: 'foreign' }] },
      select: { id: true },
    });
    expect(mockFindMany).not.toHaveBeenCalled();
  });
});
