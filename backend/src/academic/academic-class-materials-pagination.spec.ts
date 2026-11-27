import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CourseMaterialsByClassQueryDto } from './dto/course-materials-by-courses.dto';
import { LmsMaterialsQueryService } from '../lms/lms-materials-query.service';
import { PrismaService } from '../prisma/prisma.service';

/*
 * Regression for INV-TRUTH-004 / INV-TRUTH-022: GET /academic/materials?classId
 * must never present a capped page as the complete class list. Each page
 * carries an exact meta.total and a cursor the caller follows to exhaustion.
 */

const TENANT = 'tenant-1';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const ROW_COUNT = 501;

type Row = { id: string; display_order: number; created_at: Date };

// Rows already sorted by the production orderBy (display_order asc, created_at
// desc, id desc); the fake honours take, cursor and skip like the database.
const rows: Row[] = Array.from({ length: ROW_COUNT }, (_, i) => ({
  id: `m-${String(i).padStart(4, '0')}`,
  display_order: i,
  created_at: new Date(0),
}));

function buildService() {
  const findMany = jest.fn(
    async (args: {
      where?: unknown;
      orderBy?: unknown;
      take?: number;
      skip?: number;
      cursor?: { id: string };
    }) => {
      let start = 0;
      if (args.cursor) {
        const idx = rows.findIndex((r) => r.id === args.cursor?.id);
        start = idx < 0 ? rows.length : idx + (args.skip ?? 0);
      }
      return rows.slice(start, start + (args.take ?? rows.length));
    },
  );
  const count = jest.fn(async () => rows.length);
  const prisma = {
    course_materials: { findMany, count },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
  };
  const service = new LmsMaterialsQueryService(
    prisma as unknown as PrismaService,
  );
  return { service, findMany, count };
}

const caller = {
  tenantId: TENANT,
  userId: 'u1',
  userRoles: ['admin'] as never,
  classId: CLASS_ID,
  staffCapabilityRoles: ['admin'],
};

describe('class materials are paged to exhaustion, never silently capped (INV-TRUTH-004)', () => {
  it('first page is bounded, reports the exact total, and points at the next row', async () => {
    const { service, findMany, count } = buildService();
    const page = await service.listRawForClass(caller);

    expect(page.data).toHaveLength(100);
    expect(page.meta).toEqual({
      total: ROW_COUNT,
      limit: 100,
      hasMore: true,
      nextCursor: expect.any(String),
    });
    // Version-3 cursor: points at the first row NOT yet returned (m-0100).
    expect(
      JSON.parse(
        Buffer.from(page.meta.nextCursor as string, 'base64url').toString(),
      ),
    ).toMatchObject({ id: 'm-0100', position: 'at' });
    expect(findMany.mock.calls[0][0].take).toBe(101);
    expect(count).toHaveBeenCalledWith({
      where: findMany.mock.calls[0][0].where,
    });
  });

  it('following nextCursor returns every row exactly once, in order', async () => {
    const { service, findMany } = buildService();
    const seen: string[] = [];
    let after: string | undefined;
    let pages = 0;
    do {
      const page = await service.listRawForClass({ ...caller, after });
      seen.push(...page.data.map((r) => r.id));
      after = page.meta.nextCursor ?? undefined;
      pages += 1;
    } while (after && pages < 20);

    expect(seen).toEqual(rows.map((r) => r.id));
    expect(pages).toBe(6);
    expect(findMany.mock.calls[1][0]).toMatchObject({
      cursor: { id: 'm-0100' },
      skip: 0,
    });
  });

  it('orders by a stable unique tie-breaker so pages never overlap', async () => {
    const { service, findMany } = buildService();
    await service.listRawForClass(caller);
    expect(findMany.mock.calls[0][0].orderBy).toEqual([
      { display_order: 'asc' },
      { created_at: 'desc' },
      { id: 'desc' },
    ]);
  });
});

describe('the service bounds the page and validates the cursor', () => {
  it('clamps limit to the 100-row ceiling before it reaches the database', async () => {
    const { service, findMany } = buildService();
    await service.listRawForClass({ ...caller, limit: 500 });
    expect(findMany.mock.calls[0][0].take).toBe(101);
  });

  it('rejects a malformed cursor with 400 and never queries', async () => {
    const { service, findMany, count } = buildService();
    await expect(
      service.listRawForClass({ ...caller, after: 'not-a-cursor' }),
    ).rejects.toThrow(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();
    expect(count).not.toHaveBeenCalled();
  });

  it('the DTO refuses limit above 100', async () => {
    const pipe = new ValidationPipe({ transform: true });
    await expect(
      pipe.transform(
        { classId: CLASS_ID, limit: '500' },
        { type: 'query', metatype: CourseMaterialsByClassQueryDto, data: '' },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('the global forbidNonWhitelisted pipe accepts the class-materials query', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const meta = {
    type: 'query' as const,
    metatype: CourseMaterialsByClassQueryDto,
    data: '',
  };

  it('binds classId, limit and after on one @Query() object without a 400', async () => {
    const value = await pipe.transform(
      { classId: CLASS_ID, limit: '10', after: CLASS_ID },
      meta,
    );
    expect(value).toMatchObject({
      classId: CLASS_ID,
      limit: 10,
      after: CLASS_ID,
    });
  });

  it('still refuses keys the endpoint does not honour', async () => {
    await expect(
      pipe.transform({ classId: CLASS_ID, sort: 'created_at:desc' }, meta),
    ).rejects.toThrow(BadRequestException);
  });
});
