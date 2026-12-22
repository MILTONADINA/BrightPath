import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get },
}));

import {
  fetchInvoicePage,
  fetchInvoiceRows,
} from '@/lib/api/financial/invoice-list-pages';

const generation = '0123456789abcdef0123456789abcdef';

const validInvoice = {
  id: '11111111-1111-4111-8111-111111111111',
  tenant_id: '22222222-2222-4222-8222-222222222222',
  invoice_number: 'INV-1',
  student_id: '33333333-3333-4333-8333-333333333333',
  academic_year_id: '44444444-4444-4444-8444-444444444444',
  term_id: null,
  issue_date: '2026-08-01T00:00:00.000Z',
  due_date: '2026-08-31T00:00:00.000Z',
  subtotal: '0.00',
  discount_amount: null,
  total_amount: '0.00',
  amount_paid: null,
  balance: null,
  currency: null,
  status: 'pending',
  notes: null,
  created_by: '55555555-5555-4555-8555-555555555555',
  created_at: '2026-08-01T00:00:00.000Z',
  updated_at: '2026-08-01T00:00:00.000Z',
  organization_id: null,
  issued_date: null,
  deleted_at: null,
  students: {
    id: '33333333-3333-4333-8333-333333333333',
    first_name: 'Ada',
    last_name: 'Lovelace',
    admission_number: 'BP-001',
  },
  terms: null,
  academic_years: {
    id: '44444444-4444-4444-8444-444444444444',
    name: '2026',
  },
  invoiceItems: [{
    id: '66666666-6666-4666-8666-666666666666',
    tenant_id: '22222222-2222-4222-8222-222222222222',
    invoice_id: '11111111-1111-4111-8111-111111111111',
    fee_structure_id: null,
    description: 'Legacy zero item',
    quantity: 1,
    unit_price: '0.00',
    amount: null,
    created_at: '2026-08-01T00:00:00.000Z',
    updated_at: null,
  }],
};

function reconciledInvoice(overrides: Record<string, unknown> = {}) {
  return {
    ...validInvoice,
    subtotal: '100.00',
    discount_amount: '0.00',
    total_amount: '100.00',
    amount_paid: '20.00',
    balance: '80.00',
    invoiceItems: [{
      ...validInvoice.invoiceItems[0],
      unit_price: '100.00',
      amount: '100.00',
    }],
    ...overrides,
  };
}

describe('fetchInvoicePage continuation contract', () => {
  beforeEach(() => get.mockReset());

  it('preserves a valid bounded page', async () => {
    get.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, limit: 100, has_more: false, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoicePage()).resolves.toMatchObject({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
    });
  });

  it('rejects hasMore without a usable cursor instead of treating it as EOF', async () => {
    get.mockResolvedValue({
      data: {
        data: [{ id: 'invoice-1' }],
        meta: { total: 2, limit: 1, has_more: true, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('requires a generation token on every invoice page', async () => {
    get.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, limit: 100, has_more: false, next_cursor: null },
      },
    });

    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('rejects a malformed row payload instead of mapping it to an empty list', async () => {
    get.mockResolvedValue({
      data: {
        data: { error: 'proxy returned the wrong shape' },
        meta: { total: 1, limit: 100, has_more: false, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('rejects a structurally valid page whose invoice money fields are missing', async () => {
    get.mockResolvedValue({
      data: {
        data: [{ id: validInvoice.id }],
        meta: { total: 1, limit: 100, has_more: false, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('preserves genuine stored zeros and legacy null currency without inventing them', async () => {
    get.mockResolvedValue({
      data: {
        data: [validInvoice],
        meta: { total: 1, limit: 100, has_more: false, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoicePage()).resolves.toMatchObject({
      data: [{
        id: validInvoice.id,
        subtotal: '0.00',
        discount_amount: '0',
        total_amount: '0.00',
        paid_amount: '0',
        currency: null,
        invoiceItems: [{ unit_price: '0.00', amount: null }],
      }],
    });
  });

  it.each([
    ['missing student relation', { ...validInvoice, students: undefined }],
    ['malformed notes', { ...validInvoice, notes: {} }],
    ['missing notes', { ...validInvoice, notes: undefined }],
    ['missing organization identity', { ...validInvoice, organization_id: undefined }],
    ['malformed issued timestamp', { ...validInvoice, issued_date: '2026-08-01' }],
    ['malformed deletion timestamp', { ...validInvoice, deleted_at: 'deleted' }],
    ['non-canonical invoice money', { ...validInvoice, subtotal: '0' }],
    ['missing line-item update timestamp', {
      ...validInvoice,
      invoiceItems: [{ ...validInvoice.invoiceItems[0], updated_at: undefined }],
    }],
    [
      'term relation contradicts term_id',
      {
        ...validInvoice,
        term_id: '88888888-8888-4888-8888-888888888888',
        terms: null,
      },
    ],
    [
      'term relation belongs to another term',
      {
        ...validInvoice,
        term_id: '88888888-8888-4888-8888-888888888888',
        terms: {
          id: '99999999-9999-4999-8999-999999999999',
          name: 'Term 1',
        },
      },
    ],
    [
      'academic-year relation belongs to another year',
      {
        ...validInvoice,
        academic_years: {
          id: '99999999-9999-4999-8999-999999999999',
          name: '2025',
        },
      },
    ],
    [
      'line item belongs to another invoice',
      {
        ...validInvoice,
        invoiceItems: [{
          ...validInvoice.invoiceItems[0],
          invoice_id: '99999999-9999-4999-8999-999999999999',
        }],
      },
    ],
  ])('rejects authoritative relation corruption: %s', async (_label, row) => {
    get.mockResolvedValue({
      data: {
        data: [row],
        meta: { total: 1, limit: 100, has_more: false, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('rejects a page that exceeds its declared limit', async () => {
    get.mockResolvedValue({
      data: {
        data: [validInvoice, { ...validInvoice, id: '77777777-7777-4777-8777-777777777777' }],
        meta: { total: 2, limit: 1, has_more: false, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('rejects duplicate identities within a terminal first invoice page', async () => {
    get.mockResolvedValue({
      data: {
        data: [validInvoice, validInvoice],
        meta: { total: 2, limit: 100, has_more: false, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it.each([
    ['subtotal/discount/total contradiction', reconciledInvoice({ total_amount: '99.00' })],
    ['paid amount above total', reconciledInvoice({ amount_paid: '101.00', balance: '0.00' })],
    ['stored balance contradiction', reconciledInvoice({ balance: '81.00' })],
    ['line amount versus quantity/unit price', reconciledInvoice({
      invoiceItems: [{
        ...validInvoice.invoiceItems[0],
        unit_price: '99.00',
        amount: '100.00',
      }],
    })],
    ['line-item sum versus subtotal', reconciledInvoice({
      invoiceItems: [{
        ...validInvoice.invoiceItems[0],
        unit_price: '90.00',
        amount: '90.00',
      }],
    })],
  ])('rejects poisoned invoice money semantics: %s', async (_label, row) => {
    get.mockResolvedValue({
      data: {
        data: [row],
        meta: { total: 1, limit: 100, has_more: false, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('rejects a first-page false EOF and a cursor attached to EOF', async () => {
    get.mockResolvedValueOnce({
      data: {
        data: [validInvoice],
        meta: { total: 2, limit: 100, has_more: false, next_cursor: null, generation },
      },
    });
    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );

    get.mockResolvedValueOnce({
      data: {
        data: [validInvoice],
        meta: { total: 1, limit: 100, has_more: false, next_cursor: 'forged', generation },
      },
    });
    await expect(fetchInvoicePage()).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('routes explicit-limit reads through full HTTP-200 row validation', async () => {
    get.mockResolvedValue({
      data: {
        data: [{ id: validInvoice.id }],
        meta: { total: 1, limit: 10, has_more: false, next_cursor: null, generation },
      },
    });

    await expect(fetchInvoiceRows({ limit: 10 })).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('rejects an exhaustive continuation that false-EOFs before total', async () => {
    get
      .mockResolvedValueOnce({
        data: {
          data: [validInvoice],
          meta: { total: 2, limit: 100, has_more: true, next_cursor: 'next-invoice', generation },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [],
          meta: { total: 2, limit: 100, has_more: false, next_cursor: null, generation },
        },
      });

    await expect(fetchInvoiceRows()).rejects.toThrow(
      'Invoice pagination ended before the authoritative total',
    );
  });

  it('rejects an empty continuation that claims another invoice page', async () => {
    get.mockResolvedValue({
      data: {
        data: [],
        meta: {
          total: 2,
          limit: 100,
          has_more: true,
          next_cursor: 'another-invoice-page',
          generation,
        },
      },
    });

    await expect(fetchInvoicePage({ after: 'current-invoice-page' })).rejects.toThrow(
      'Invoice list omitted authoritative pagination metadata',
    );
  });

  it('rejects same-total mixed generations and duplicate invoice identities', async () => {
    get
      .mockResolvedValueOnce({
        data: {
          data: [validInvoice],
          meta: { total: 2, limit: 100, has_more: true, next_cursor: 'next-invoice', generation },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{
            ...validInvoice,
            id: '77777777-7777-4777-8777-777777777777',
            invoiceItems: [],
          }],
          meta: { total: 2, limit: 100, has_more: false, next_cursor: null, generation: 'f'.repeat(32) },
        },
      });
    await expect(fetchInvoiceRows()).rejects.toThrow(
      'Invoice pagination snapshot changed between pages',
    );

    get
      .mockResolvedValueOnce({
        data: {
          data: [validInvoice],
          meta: { total: 2, limit: 100, has_more: true, next_cursor: 'next-invoice', generation },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [validInvoice],
          meta: { total: 2, limit: 100, has_more: false, next_cursor: null, generation },
        },
      });
    await expect(fetchInvoiceRows()).rejects.toThrow(
      'Invoice pagination repeated a row identity',
    );
  });

  it('reads the canonical flat no-total envelope without inventing a count', async () => {
    get.mockResolvedValue({ data: {
      success: true,
      data: [validInvoice],
      meta: { has_more: false, next_cursor: null, prev_cursor: null, limit: 25,
        timestamp: '2026-12-22T00:00:00.000Z', generation },
    } });
    const page = await fetchInvoicePage({ limit: 25 });
    expect(page.data[0].id).toBe(validInvoice.id);
    expect(page.meta).toEqual({ hasMore: false, nextCursor: null, limit: 25, generation });
    expect(page.meta).not.toHaveProperty('total');
    expect(get).toHaveBeenCalledWith('/finance/invoices', { params: { limit: 25 } });
  });

  it('walks three snake_case pages without a total and forwards the exact next_cursor', async () => {
    const rows = Array.from({ length: 3 }, (_, index) => ({
      ...validInvoice,
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      invoiceItems: [],
    }));
    for (const [index, row] of rows.entries()) {
      get.mockResolvedValueOnce({ data: {
        success: true, data: [row],
        meta: { has_more: index < 2, next_cursor: index < 2 ? `page-${index + 2}` : null,
          prev_cursor: null, limit: 100, timestamp: '2026-12-22T00:00:00.000Z', generation },
      } });
    }
    await expect(fetchInvoiceRows({ status: 'pending' })).resolves.toEqual(rows);
    expect(get).toHaveBeenNthCalledWith(2, '/finance/invoices', {
      params: { status: 'pending', limit: 100, after: 'page-2' },
    });
    expect(get).toHaveBeenNthCalledWith(3, '/finance/invoices', {
      params: { status: 'pending', limit: 100, after: 'page-3' },
    });
  });

  it.each([
    { hasMore: false, nextCursor: null },
    { has_more: false, next_cursor: null, hasMore: false },
    { has_more: false, next_cursor: null, nextCursor: null },
    { has_more: false },
    { next_cursor: null },
    { has_more: 'false', next_cursor: null },
    { has_more: true, next_cursor: null },
    { has_more: true, next_cursor: '' },
    { has_more: true, next_cursor: 'c'.repeat(2049) },
    { has_more: false, next_cursor: 'unexpected' },
    { has_more: false, next_cursor: null, total: -1 },
    { has_more: false, next_cursor: null, limit: 101 },
  ])('refuses invalid invoice wire metadata %j', async (meta) => {
    get.mockResolvedValue({ data: { data: [], meta: { limit: 100, generation, ...meta } } });
    await expect(fetchInvoicePage()).rejects.toThrow('Invoice list omitted authoritative pagination metadata');
  });
});
