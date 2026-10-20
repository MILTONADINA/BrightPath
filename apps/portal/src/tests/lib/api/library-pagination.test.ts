import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));
import { fetchLibraryRows } from '@/lib/api/library/pagination';
import { fetchBooks, fetchBorrowings, fetchFines, fetchOverdueBooks } from '@/lib/api/library/books';
import { fetchLibraryBooksList, fetchLibraryTransactions, fetchOverdueBooksList } from '@/lib/api/library/resources';

// Real axios shape: the API envelope is nested under the response's `.data`.
const wire = (body: Record<string, unknown>) => ({ data: { success: true, ...body } });

beforeEach(() => { get.mockReset(); });

describe('library callers consume numbered pages', () => {
  it.each([
    ['books', () => fetchBooks({ category: 'fiction' })],
    ['book management', () => fetchLibraryBooksList('math')],
    ['borrowings', () => fetchBorrowings({ borrowerId: 'student' })],
    ['overdue loans', () => fetchOverdueBooks()],
    ['fines', () => fetchFines({ status: 'pending' })],
    ['transactions', () => fetchLibraryTransactions('2026-10-17')],
    ['overdue display', () => fetchOverdueBooksList('2026-10-17')],
  ])('%s includes records after the first 100', async (_name, fetch) => {
    const rows = Array.from({ length: 137 }, (_, id) => ({ id: String(id), amount: '1.00', borrowed_date: '2026-10-01', due_date: '2026-10-02' }));
    get.mockImplementation((_path, { params }) => Promise.resolve(wire({
      data: rows.slice((params.page - 1) * params.limit, params.page * params.limit),
      meta: { page: params.page, limit: params.limit, hasMore: params.page === 1 },
    })));
    const result = await fetch();
    expect(result).toHaveLength(137);
    expect(result[result.length - 1]?.id).toBe('136');
    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[1][1].params).toEqual({ ...get.mock.calls[0][1].params, page: 2, limit: 100 });
  });

  it('refuses a response without authoritative continuation metadata', async () => {
    get.mockResolvedValue(wire({ data: [] }));
    await expect(fetchLibraryRows('/library/books')).rejects.toThrow('omitted authoritative page metadata');
  });

  it('errors loudly at the hard row ceiling instead of truncating or looping on', async () => {
    get.mockImplementation((_path, { params }) => Promise.resolve(wire({
      data: Array.from({ length: 100 }, (_, i) => ({ id: `${params.page}-${i}` })),
      meta: { page: params.page, limit: 100, hasMore: true },
    })));
    await expect(fetchLibraryRows('/library/books')).rejects.toThrow();
    expect(get.mock.calls.length).toBeLessThanOrEqual(202);
  });
});
