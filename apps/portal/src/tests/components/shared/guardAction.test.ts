import { describe, it, expect, vi, beforeEach } from 'vitest';

const toast = vi.fn();
const logError = vi.fn();

vi.mock('@/hooks/useToast', () => ({ toast: (...args: unknown[]) => toast(...args) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: (...args: unknown[]) => logError(...args) },
}));

import { reportActionError, guardSubmit, guardAction } from '@/components/shared/guardAction';

beforeEach(() => {
  toast.mockClear();
  logError.mockClear();
});

describe('reportActionError', () => {
  it('shows a destructive toast with the error message and logs it', () => {
    const err = new Error('boom');
    reportActionError(err, 'Custom title');
    expect(toast).toHaveBeenCalledWith({
      title: 'Custom title',
      description: 'boom',
      variant: 'destructive',
    });
    expect(logError).toHaveBeenCalledWith('Custom title', err);
  });

  it('uses the default title and a generic description for non-Error values', () => {
    reportActionError('nope');
    expect(toast).toHaveBeenCalledWith({
      title: 'Action failed',
      description: 'Please try again.',
      variant: 'destructive',
    });
  });
});

describe('guardSubmit', () => {
  it('passes values through and does not toast on success', async () => {
    const fn = vi.fn().mockResolvedValue(undefined);
    await guardSubmit(fn)({ a: 1 });
    expect(fn).toHaveBeenCalledWith({ a: 1 });
    expect(toast).not.toHaveBeenCalled();
  });

  it('swallows a rejection and toasts with the default title', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('save failed'));
    await expect(guardSubmit(fn)({})).resolves.toBeUndefined();
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Could not save changes', description: 'save failed', variant: 'destructive' }),
    );
  });

  it('also reports a synchronous throw', async () => {
    const fn = vi.fn(() => {
      throw new Error('sync throw');
    });
    await expect(guardSubmit(fn, 'Mine')({})).resolves.toBeUndefined();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mine', description: 'sync throw' }));
  });
});

describe('guardAction', () => {
  it('returns a synchronous handler and toasts when the callback rejects', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('click failed'));
    const handler = guardAction(fn);
    expect(handler()).toBeUndefined();
    await vi.waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Action failed', description: 'click failed', variant: 'destructive' }),
    );
  });

  it('uses a custom title and does not toast on success', async () => {
    const ok = vi.fn().mockResolvedValue(undefined);
    guardAction(ok, 'T')();
    await vi.waitFor(() => expect(ok).toHaveBeenCalled());
    expect(toast).not.toHaveBeenCalled();

    guardAction(() => Promise.reject(new Error('x')), 'T')();
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'T' })));
  });
});
