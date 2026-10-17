import { listSupportTicketPage } from './platform-support-ticket-page.helper';

describe('listSupportTicketPage', () => {
  const queryRaw = jest.fn();
  const prisma = { $queryRaw: queryRaw } as never;

  beforeEach(() => jest.clearAllMocks());

  it('caps a page at 100 and keeps population aggregates independent of the preview', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      id: `ticket-${index}`,
      created_at: new Date(2026, 7, 24, 0, 0, 101 - index),
    }));
    queryRaw
      .mockResolvedValueOnce(rows)
      .mockResolvedValueOnce([{ total: 250n }])
      .mockResolvedValueOnce([
        { total: 999n, open: 400n, in_progress: 99n, resolved: 500n },
      ]);

    const page = await listSupportTicketPage(prisma, { limit: 10_000 });

    expect(page.data).toHaveLength(100);
    expect(page.meta).toEqual(
      expect.objectContaining({ total: 250, limit: 100, hasMore: true }),
    );
    expect(page.meta.nextCursor).toEqual(expect.any(String));
    expect(page.aggregates).toEqual({
      total: 999,
      open: 400,
      inProgress: 99,
      resolved: 500,
    });
  });

  it('applies status and search in SQL instead of filtering the loaded page', async () => {
    queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ total: 0n }])
      .mockResolvedValueOnce([
        { total: 8n, open: 2n, in_progress: 1n, resolved: 5n },
      ]);

    await listSupportTicketPage(prisma, {
      limit: 25,
      status: 'open',
      search: 'refund',
    });

    const rowsQuery = queryRaw.mock.calls[0][0] as {
      strings: string[];
      values: unknown[];
    };
    expect(rowsQuery.strings.join('?')).toContain('st.status = ?');
    expect(rowsQuery.strings.join('?')).toContain('st.subject ILIKE ?');
    expect(rowsQuery.values).toEqual(
      expect.arrayContaining(['open', '%refund%', 26]),
    );
  });
});
