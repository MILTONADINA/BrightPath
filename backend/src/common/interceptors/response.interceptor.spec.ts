import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ResponseInterceptor } from './response.interceptor';
import { lastValueFrom, of } from 'rxjs';
import { isColourValue } from '../ux/ux-status-semantics.helper';

describe('ResponseInterceptor', () => {
  let interceptor;

  beforeEach(() => {
    interceptor = new ResponseInterceptor();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  it('should wrap plain data in standard response format', (done) => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET' }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    };
    const handler = { handle: () => of({ id: '1', name: 'Test' }) };
    interceptor.intercept(context, handler).subscribe((result) => {
      expect(result.success).toBe(true);
      expect(result.data).toEqual({ id: '1', name: 'Test' });
      done();
    });
  });

  it('should pass through already formatted data', (done) => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET' }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    };
    const handler = { handle: () => of({ success: true, data: 'formatted' }) };
    interceptor.intercept(context, handler).subscribe((result) => {
      expect(result.success).toBe(true);
      done();
    });
  });

  describe('DELETE message (line 74)', () => {
    it('should set Deleted successfully', async () => {
      const { ResponseInterceptor } = require('./response.interceptor');
      const i = new ResponseInterceptor();
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({ method: 'DELETE' }),
          getResponse: () => ({ statusCode: 200 }),
        }),
      } as any;
      const next = { handle: () => require('rxjs').of({ id: 1 }) };
      const r = await i.intercept(ctx, next).toPromise();
      expect(r.message).toBe('Deleted successfully');
    });
  });
  describe('PATCH message (line 76)', () => {
    it('should set Updated successfully', async () => {
      const { ResponseInterceptor } = require('./response.interceptor');
      const i = new ResponseInterceptor();
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({ method: 'PATCH' }),
          getResponse: () => ({ statusCode: 200 }),
        }),
      } as any;
      const next = { handle: () => require('rxjs').of({ id: 1 }) };
      const r = await i.intercept(ctx, next).toPromise();
      expect(r.message).toBe('Updated successfully');
    });
  });

  // INV-TRUTH-004. This test used to assert `meta.total === 3` for a bare
  // array, i.e. it PINNED the defect: the envelope cannot see the handler's
  // `take`, so publishing the page length as `total` told every consumer —
  // including the OpenAPI-generated Dart SDK and the portal's fail-loud
  // pagination guards — that a capped page was the whole set.
  it('reports how many items THIS response carries, never a total', (done) => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET' }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    };
    const handler = { handle: () => of([{ id: 1 }, { id: 2 }, { id: 3 }]) };
    interceptor.intercept(context, handler).subscribe((result) => {
      expect(result.data).toHaveLength(3);
      expect(result.meta.count).toBe(3);
      expect(result.meta.total).toBeUndefined();
      done();
    });
  });
});

// Feature 40 D4 anchor, rows FR-018, US-40.1 (BP-UX-THEME-CONTRACT-001): server-supplied facet only; the UI
// half of the criterion is carried by the D3 Playwright/Vitest/Dart cases.
describe('BPA-UX-ACCESSIBILITY D4', () => {
  const ctx = (method = 'GET') =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ method, path: '/api/v1/finance/invoices' }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    }) as any;
  const wrap = async (payload: unknown) => {
    const i = new ResponseInterceptor();
    const r = await lastValueFrom(
      i.intercept(ctx(), { handle: () => of(payload) } as any),
    );
    // The timestamp is the only legitimately varying field.
    return { ...r, meta: { ...r.meta, timestamp: 'T' } };
  };

  afterEach(() => jest.restoreAllMocks());

  it('BP-UX-THEME-CONTRACT-AC-001: changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const amount = new Prisma.Decimal('1500.00');
    const issuedAt = new Date('2026-11-01T08:00:00.000Z');
    const invoice = (statusColour: string) => ({
      id: 'inv-1',
      status: 'OVERDUE',
      status_color: statusColour,
      reminder: { severity: statusColour, severityHex: statusColour },
      amount,
      issued_at: issuedAt,
      // A generic colour is user data (a school-chosen category colour).
      category: { label: 'Boarding', color: '#123456' },
      // Arabic and Ethiopic text pass through untouched.
      payer_label: 'وليّ الأمر INV-2026-001',
      note: 'ክፍያ',
    });
    const mockupHex = invoice('#16A34A');
    const changedToken = invoice('rgb(185 28 28)');

    const a = await wrap(mockupHex);
    const b = await wrap(changedToken);

    // Changing the theme value changes nothing on the wire: the API carries
    // the semantic value only, so no palette is frozen into the contract.
    expect(a).toEqual(b);
    expect(a.data).toEqual({
      id: 'inv-1',
      status: 'OVERDUE',
      reminder: {},
      amount,
      issued_at: issuedAt,
      category: { label: 'Boarding', color: '#123456' },
      payer_label: 'وليّ الأمر INV-2026-001',
      note: 'ክፍያ',
    });
    // Exact-money and timestamp instances are passed through, not cloned.
    expect((a.data as any).amount).toBe(amount);
    expect((a.data as any).issued_at).toBe(issuedAt);
    // The handler's own object is never mutated (it may be cached).
    expect(mockupHex.status_color).toBe('#16A34A');
    expect(mockupHex.reminder.severity).toBe('#16A34A');

    // A status whose VALUE is a colour (hex, function or CSS name) is not a
    // status; every shape is removed, a semantic value is kept.
    for (const colour of ['#0f0', '#00ff0080', 'hsl(120 100% 25%)', 'Green', 'oklch(0.6 0.2 140)']) {
      const r = await wrap([{ id: 'm1', status: colour, payment_status: 'PAID' }]);
      expect(r.data).toEqual([{ id: 'm1', payment_status: 'PAID' }]);
    }
    expect(isColourValue('PAID')).toBe(false);
    expect(isColourValue('PRESENT')).toBe(false);

    // The stripped paths are logged without values.
    warn.mockClear();
    await wrap({ status: '#ff0000' });
    const logged = String(warn.mock.calls[0][0]);
    expect(JSON.parse(logged).paths).toEqual(['status']);
    expect(logged).not.toContain('#ff0000');
  });
});
