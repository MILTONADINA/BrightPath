import request from 'supertest';
import { invoiceFindingsHarness } from './finance-invoice-findings.spec-helper';

describe('R3-admin-02 invoice list traversal over HTTP', () => {
  let h: Awaited<ReturnType<typeof invoiceFindingsHarness>>;
  beforeAll(async () => {
    h = await invoiceFindingsHarness();
  });
  afterAll(() => h.app.close());

  it('R3-admin-02 exposes spec meta and makes every row after the first 25 reachable exactly once', async () => {
    const seen: string[] = [];
    let after: string | null = null;
    for (const expectedSize of [25, 25, 6]) {
      const response = await request(h.app.getHttpServer())
        .get('/finance/invoices')
        .query(after ? { after } : {});
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      const page = response.body.data;
      expect(Array.isArray(page)).toBe(true);
      expect(page).toHaveLength(expectedSize);
      expect(response.body.meta).toEqual({
        has_more: expectedSize === 25,
        next_cursor: expectedSize === 25 ? expect.any(String) : null,
        prev_cursor: null,
        limit: 25,
        timestamp: expect.any(String),
        generation: 'a'.repeat(32),
      });
      expect(response.body.meta).not.toHaveProperty('hasMore');
      expect(response.body.meta).not.toHaveProperty('nextCursor');
      expect(Number.isNaN(Date.parse(response.body.meta.timestamp))).toBe(
        false,
      );
      expect(response.body.meta.total).toBeUndefined();
      for (const row of page) {
        expect(row.total_amount).toBe('100.00');
        expect(row.amount_paid).toBe('0.00');
        seen.push(row.id);
      }
      after = response.body.meta.next_cursor;
    }
    expect(seen).toEqual(h.rows.map((row) => row.id));
    expect(new Set(seen).size).toBe(56);
    expect(h.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        take: 26,
        cursor: { id: h.rows[50].id },
        skip: 0,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('accepts at most 100 per page and rejects oversized or malformed limits', async () => {
    const response = await request(h.app.getHttpServer()).get(
      '/finance/invoices?limit=100',
    );
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(56);
    expect(response.body.meta.limit).toBe(100);
    expect(response.body.meta.has_more).toBe(false);
    for (const limit of ['101', '0', '-1', '1.5', 'not-a-number']) {
      const invalid = await request(h.app.getHttpServer())
        .get('/finance/invoices')
        .query({ limit });
      expect(invalid.status).toBe(400);
    }
  });

  it.each(['page=2', 'before=unused', 'sort=id:asc'])(
    'refuses unsupported %s rather than silently returning page one',
    async (query) => {
      const response = await request(h.app.getHttpServer()).get(
        `/finance/invoices?${query}`,
      );
      expect(response.status).toBe(400);
    },
  );
});
