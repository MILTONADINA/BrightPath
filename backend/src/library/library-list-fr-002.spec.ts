import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LibraryCopiesService } from './library-copies.service';
import { LibraryLicencesService } from './library-licences.service';
import { LibraryTitlesService } from './library-titles.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  LibraryCopyListQueryDto,
  LibraryCursorListQueryDto,
} from './dto/library-cursor-list.dto';

/**
 * FR-002 (BP-GLOBAL-AC-002): every target library list is cursor-paginated with
 * a page size of 1..100, declares completeness, and refuses an oversized or
 * malformed cursor before any read.
 */
const TENANT = 'tenant-fr002';
const ACTOR = 'user-fr002';

function validate(payload: Record<string, unknown>, cls: new () => object) {
  return validateSync(plainToInstance(cls, payload), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
}

function rowsOf(prefix: string, count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${i + 1}`,
    organization_id: 'org-fr002',
    created_at: new Date(Date.UTC(2026, 10, 10, 8, 0, count - i)),
  }));
}

describe('FR-002 library lists are cursor-paginated with a page cap of 100', () => {
  let findMany: jest.Mock;
  let count: jest.Mock;
  let prisma: Record<string, unknown>;

  beforeEach(() => {
    findMany = jest.fn();
    count = jest.fn(async () => 3);
    const delegate = { findMany, count };
    prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'librarian', organization_id: 'org-fr002' },
          ]),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      library_titles: delegate,
      library_copies: delegate,
      library_licences: delegate,
      // FR-006: the licence page counts active seats in one grouped read.
      library_licence_seats: { groupBy: jest.fn().mockResolvedValue([]) },
    };
  });

  it('FR-002 the DTO accepts 1..100 and refuses 0, 101, non-integers and oversized cursors', () => {
    expect(validate({ limit: 100 }, LibraryCursorListQueryDto)).toHaveLength(0);
    expect(validate({ limit: 1 }, LibraryCursorListQueryDto)).toHaveLength(0);
    expect(validate({ limit: 0 }, LibraryCursorListQueryDto)).not.toHaveLength(
      0,
    );
    expect(
      validate({ limit: 101 }, LibraryCursorListQueryDto),
    ).not.toHaveLength(0);
    expect(
      validate({ limit: 'many' }, LibraryCursorListQueryDto),
    ).not.toHaveLength(0);
    expect(
      validate({ cursor: 'x'.repeat(2049) }, LibraryCursorListQueryDto),
    ).not.toHaveLength(0);
    expect(
      validate({ title_id: 'not-a-uuid' }, LibraryCopyListQueryDto),
    ).not.toHaveLength(0);
  });

  it('FR-002 a page reads limit+1 rows, returns limit rows and declares hasMore with a cursor to the first unseen row', async () => {
    findMany.mockResolvedValue(rowsOf('copy', 3));
    const service = new LibraryCopiesService(
      prisma as unknown as PrismaService,
    );

    const page = await service.listCopies(TENANT, ACTOR, { limit: 2 });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 3, orderBy: expect.any(Array) }),
    );
    expect(page.data.map((row) => row.id)).toEqual(['copy-1', 'copy-2']);
    expect(page.meta).toMatchObject({ total: 3, limit: 2, hasMore: true });
    const cursor = JSON.parse(
      Buffer.from(page.meta.nextCursor as string, 'base64url').toString('utf8'),
    ) as { id: string; position: string };
    expect(cursor).toEqual({ version: 3, id: 'copy-3', position: 'at' });
  });

  it('FR-002 an absent limit reads the default page of 25, and a caller bypassing the DTO is still capped at 100', async () => {
    findMany.mockResolvedValue([]);
    const titles = new LibraryTitlesService(prisma as unknown as PrismaService);

    await titles.listTitles(TENANT, ACTOR, {});
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 26 }),
    );

    await titles.listTitles(TENANT, ACTOR, { limit: 500 });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 101 }),
    );
  });

  it('FR-002 a malformed cursor is refused as 400 before any row is read', async () => {
    const licences = new LibraryLicencesService(
      prisma as unknown as PrismaService,
    );

    await expect(
      licences.listLicences(TENANT, ACTOR, { cursor: 'not-a-cursor!!' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('FR-002 a copy list for one title is filtered to that title inside the tenant and school scope', async () => {
    findMany.mockResolvedValue([]);
    const service = new LibraryCopiesService(
      prisma as unknown as PrismaService,
    );

    await service.listCopies(TENANT, ACTOR, {
      title_id: '11111111-1111-4111-8111-111111111111',
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          title_id: '11111111-1111-4111-8111-111111111111',
          organization_id: { in: ['org-fr002'] },
        }),
      }),
    );
  });

  it('FR-002 the final page declares hasMore false and no cursor', async () => {
    findMany.mockResolvedValue(rowsOf('licence', 2));
    const service = new LibraryLicencesService(
      prisma as unknown as PrismaService,
    );

    const page = await service.listLicences(TENANT, ACTOR, { limit: 5 });

    expect(page.meta).toMatchObject({ hasMore: false, nextCursor: null });
    expect(page.data).toHaveLength(2);
    expect(page.data[0]).toMatchObject({ active_seats: 0 });
  });

  it('library-list-pages.helper:libraryPageLimit clamps a bypassing caller into 1..100 on every list service', async () => {
    findMany.mockResolvedValue([]);
    const copies = new LibraryCopiesService(prisma as unknown as PrismaService);
    const licences = new LibraryLicencesService(
      prisma as unknown as PrismaService,
    );

    await copies.listCopies(TENANT, ACTOR, { limit: 0 });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 2 }),
    );
    await licences.listLicences(TENANT, ACTOR, { limit: 100000 });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 101 }),
    );
  });

  it('library-list-pages.helper:libraryPageCursor resumes at the cursor row inside the tenant and school scope', async () => {
    findMany.mockResolvedValue(rowsOf('copy', 3));
    const service = new LibraryCopiesService(
      prisma as unknown as PrismaService,
    );
    const first = await service.listCopies(TENANT, ACTOR, { limit: 2 });

    findMany.mockResolvedValue([]);
    await service.listCopies(TENANT, ACTOR, {
      limit: 2,
      cursor: first.meta.nextCursor as string,
    });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        cursor: { id: 'copy-3' },
        skip: 0,
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: { in: ['org-fr002'] },
        }),
      }),
    );
  });
});
