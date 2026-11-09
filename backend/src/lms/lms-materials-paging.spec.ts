import { BadRequestException } from '@nestjs/common';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import type { PrismaService } from '../prisma/prisma.service';

// INV-TRUTH-004: the class / detailed / by-courses material reads are keyset
// pages. None may silently stop at a fixed row cap; each reports total/hasMore.
function build() {
  const findMany = jest.fn();
  const count = jest.fn();
  const prisma = {
    course_materials: { findMany, count },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
  } as unknown as PrismaService;
  return { service: new LmsMaterialsQueryService(prisma), findMany, count };
}

const rowsOf = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${String(i).padStart(4, '0')}`,
    tenant_id: 't1',
    file_size_bytes: i === 0 ? BigInt(7) : null,
    visibility: 'students_only',
    courses: null,
    created_at: new Date(),
  }));

const base = { tenantId: 't1', userId: 'u1', userRoles: ['admin' as const] };

describe.each([
  [
    'listRawForClass',
    (s: LmsMaterialsQueryService, extra: object) =>
      s.listRawForClass({ ...base, classId: 'cls', ...extra }),
    [{ display_order: 'asc' }, { created_at: 'desc' }, { id: 'desc' }],
  ],
  [
    'listDetailed',
    (s: LmsMaterialsQueryService, extra: object) =>
      s.listDetailed({ ...base, classId: 'cls', ...extra }),
    [{ created_at: 'desc' }, { id: 'desc' }],
  ],
])('%s keyset page', (_name, call, expectedOrder) => {
  it('returns more than the old 500/100 row caps without truncating: limit+1 probe, hasMore, nextCursor, exact total', async () => {
    const { service, findMany, count } = build();
    findMany.mockResolvedValue(rowsOf(101));
    count.mockResolvedValue(650);
    const page = await call(service, { limit: 100 });
    const args = findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(args.orderBy).toEqual(expectedOrder);
    expect(count.mock.calls[0][0].where).toEqual(args.where);
    expect(args.where).toMatchObject({ tenant_id: 't1', class_id: 'cls' });
    expect(page.data).toHaveLength(100);
    expect(page.meta).toMatchObject({ total: 650, limit: 100, hasMore: true });
    expect(page.meta.nextCursor).toEqual(expect.any(String));
  });

  it('follows nextCursor inclusively (cursor row = first unseen, skip 0)', async () => {
    const { service, findMany, count } = build();
    const rows = rowsOf(4);
    findMany.mockResolvedValue(rows);
    count.mockResolvedValue(4);
    const first = await call(service, { limit: 3 });
    findMany.mockResolvedValue([rows[3]]);
    const last = await call(service, {
      limit: 3,
      after: first.meta.nextCursor,
    });
    const args = findMany.mock.calls[1][0];
    expect(args.cursor).toEqual({ id: rows[3].id });
    expect(args.skip).toBe(0);
    expect(last.meta).toMatchObject({ hasMore: false, nextCursor: null });
  });

  it('clamps limit to 100 and defaults to 100', async () => {
    const { service, findMany, count } = build();
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    await call(service, { limit: 5000 });
    expect(findMany.mock.calls[0][0].take).toBe(101);
    await call(service, {});
    expect(findMany.mock.calls[1][0].take).toBe(101);
  });

  it('rejects a malformed cursor', async () => {
    const { service } = build();
    await expect(call(service, { after: '%%%not-a-cursor' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('serialises BigInt file sizes to numbers', async () => {
    const { service, findMany, count } = build();
    findMany.mockResolvedValue(rowsOf(1));
    count.mockResolvedValue(1);
    const page = await call(service, {});
    expect(page.data[0].file_size_bytes).toBe(7);
  });
});
