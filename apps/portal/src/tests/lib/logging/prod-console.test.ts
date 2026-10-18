import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prodConsole as canonicalProdConsole } from '@/lib/production-logger';
import { prodConsole } from '@/lib/logging/prod-console';

describe('logging/prod-console compatibility export', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => vi.restoreAllMocks());

  it('re-exports the canonical production logger by identity', () => {
    expect(prodConsole).toBe(canonicalProdConsole);
  });

  it('exposes each canonical logging level', () => {
    expect(Object.keys(prodConsole).sort()).toEqual([
      'debug',
      'error',
      'info',
      'log',
      'warn',
    ]);
  });

  it('sends errors through the canonical console sink', () => {
    prodConsole.error('failure', { code: 42 });
    expect(console.error).toHaveBeenCalledWith('failure', { code: 42 });
  });

  it('sends warnings through the canonical console sink', () => {
    prodConsole.warn('heads up');
    expect(console.warn).toHaveBeenCalledWith('heads up');
  });

  it('does not recurse when the compatibility log method is called', () => {
    expect(() => prodConsole.log('oauth session established')).not.toThrow();
  });
});
