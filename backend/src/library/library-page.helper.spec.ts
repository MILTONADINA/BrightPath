import type { ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  LibraryPageQueryDto,
  ListLegacyLibraryBooksQueryDto,
  ListLegacyLibraryBorrowingsQueryDto,
} from './dto/library-list-query.dto';
import { libraryPageArgs, toLibraryPage } from './library-page.helper';

describe('Legacy library pagination', () => {
  it('survives the global ResponseInterceptor without a nested envelope', async () => {
    const page = toLibraryPage([{ id: 1 }], { page: 1, limit: 25 });
    const wire = await lastValueFrom(
      new ResponseInterceptor<typeof page>().intercept(
        {
          switchToHttp: () => ({
            getRequest: () => ({}),
            getResponse: () => ({}),
          }),
        } as ExecutionContext,
        { handle: () => of(page) },
      ),
    );
    expect(wire).toEqual({
      success: true,
      data: [{ id: 1 }],
      meta: { page: 1, limit: 25, hasMore: false },
    });
  });

  it('uses platform defaults and reports an authoritative continuation', () => {
    expect(libraryPageArgs()).toEqual({ skip: 0, take: 26 });
    expect(
      toLibraryPage(Array.from({ length: 26 }, (_, id) => ({ id }))),
    ).toEqual({
      success: true,
      data: Array.from({ length: 25 }, (_, id) => ({ id })),
      meta: { page: 1, limit: 25, hasMore: true },
    });
    expect(toLibraryPage([], { page: 3, limit: 100 })).toEqual({
      success: true,
      data: [],
      meta: { page: 3, limit: 100, hasMore: false },
    });
  });

  it('covers more than 100 rows in distinct pages with stable offsets', () => {
    const all = Array.from({ length: 201 }, (_, id) => ({ id }));
    const collected: typeof all = [];
    for (let page = 1; page <= 3; page++) {
      const query = { page, limit: 100 };
      const { skip, take } = libraryPageArgs(query);
      const result = toLibraryPage(all.slice(skip, skip + take), query);
      expect(result.data.length).toBeLessThanOrEqual(100);
      expect(result.meta.hasMore).toBe(page < 3);
      collected.push(...result.data);
    }
    expect(collected).toEqual(all);
  });

  it.each([
    LibraryPageQueryDto,
    ListLegacyLibraryBooksQueryDto,
    ListLegacyLibraryBorrowingsQueryDto,
  ])(
    'refuses a page past the ceiling instead of silently serving page one (%p)',
    async (Dto) => {
      const last = plainToInstance(Dto, { page: '100000', limit: '100' });
      expect(await validate(last)).toEqual([]);
      expect(libraryPageArgs(last)).toEqual({ skip: 9_999_900, take: 101 });

      const past = await validate(plainToInstance(Dto, { page: '100001' }));
      expect(past.map((error) => error.property)).toEqual(['page']);
      expect(Object.keys(past[0].constraints ?? {})).toEqual(['max']);
    },
  );

  it.each([
    LibraryPageQueryDto,
    ListLegacyLibraryBooksQueryDto,
    ListLegacyLibraryBorrowingsQueryDto,
  ])('validates query bounds on %p', async (Dto) => {
    const valid = plainToInstance(Dto, { page: '2', limit: '100' });
    expect(await validate(valid)).toEqual([]);
    expect(valid.page).toBe(2);
    expect(valid.limit).toBe(100);
    for (const query of [
      { limit: '101' },
      { limit: '0' },
      { page: '0' },
      { page: '100001' },
      { limit: 'invalid' },
    ]) {
      expect(
        (await validate(plainToInstance(Dto, query))).length,
      ).toBeGreaterThan(0);
    }
  });
});
