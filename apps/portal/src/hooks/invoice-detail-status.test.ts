import { describe, expect, it } from 'vitest';
import { resolveInvoiceDetailState } from './invoice-detail-status';

const base = { isLoading: false, isError: false, error: null, hasInvoice: true };

describe('resolveInvoiceDetailState', () => {
  it('shows loading first, even when a stale error is also present', () => {
    expect(
      resolveInvoiceDetailState({ ...base, isLoading: true, isError: true, error: { response: { status: 500 } } }),
    ).toBe('loading');
  });

  it('maps a 404 response to not-found rather than an error screen', () => {
    expect(
      resolveInvoiceDetailState({
        ...base,
        isError: true,
        hasInvoice: false,
        error: { response: { status: 404 } },
      }),
    ).toBe('not-found');
  });

  it('maps server and transport failures to error', () => {
    expect(
      resolveInvoiceDetailState({ ...base, isError: true, error: { response: { status: 500 } } }),
    ).toBe('error');
    expect(resolveInvoiceDetailState({ ...base, isError: true, error: new Error('Network Error') })).toBe(
      'error',
    );
  });

  it('is ready only when the invoice is present, and not-found when the query succeeded empty', () => {
    expect(resolveInvoiceDetailState(base)).toBe('ready');
    expect(resolveInvoiceDetailState({ ...base, hasInvoice: false })).toBe('not-found');
  });
});
