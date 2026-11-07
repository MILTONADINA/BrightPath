// INV-VERIFY-024-CLASS: Enumerates every production portal source file under src to prove invalidation is never returned from a mutation callback.
/**
 * A mutation's own `onSuccess` must not RETURN the cache invalidation
 * (INV-TRUTH-027, cycle-1 P1). TanStack awaits a promise returned from
 * `onSuccess`, which holds the mutation in `pending` and delays the caller's
 * `mutate(..., { onSuccess })` confirmation/receipt step until the refetch ends.
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

vi.mock('@/lib/api/financial', () => ({
  recordPaymentFromHook: vi.fn().mockResolvedValue({ id: 'pay-1' }),
}));
vi.mock('@/lib/api/grades', () => ({
  bulkUpdateGrades: vi.fn().mockResolvedValue({ success: 2, failed: 0 }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn().mockReturnValue({ profile: { id: 'user-1', tenant_id: 'tenant-1' } }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
  logPaymentProcessing: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { useRecordPayment } from '@/hooks/useFees/invoices-payments';
import { useBulkUpdateGrades } from '@/hooks/useBulkOperations';

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // A refetch that never settles models a very slow network.
  const invalidate = vi
    .spyOn(queryClient, 'invalidateQueries')
    .mockImplementation(() => new Promise<void>(() => undefined));
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  return { invalidate, wrapper };
}

describe('mutation onSuccess does not wait for cache invalidation', () => {
  it('useRecordPayment reaches success (receipt step) while invalidation is pending', async () => {
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useRecordPayment(), { wrapper });
    const onSuccess = vi.fn();
    act(() => {
      result.current.mutate(
        { invoice_id: 'i1', amount: 10, payment_method: 'cash' } as never,
        { onSuccess },
      );
    });
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(invalidate).toHaveBeenCalled();
  });

  it('useBulkUpdateGrades reaches success while invalidation is pending', async () => {
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useBulkUpdateGrades(), { wrapper });
    const onSuccess = vi.fn();
    act(() => {
      result.current.mutate({ grades: [] }, { onSuccess });
    });
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(invalidate).toHaveBeenCalled();
  });
});

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === 'tests' || name === 'node_modules') continue;
      sourceFiles(full, out);
    } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

describe('source guard: invalidation is voided, never returned', () => {
  it('has no `return queryClient.invalidateQueries`, `return Promise.all([ invalidate...` or arrow-returned invalidation', () => {
    const offenders: string[] = [];
    const root = join(process.cwd(), 'src');
    for (const file of sourceFiles(root)) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        const returnsInvalidate = /\breturn\s+(queryClient|qc)\.(invalidate|refetch)Queries\(/.test(line);
        const arrowInvalidate = /(onSuccess|onSettled)\s*:\s*\([^)]*\)\s*=>\s*(queryClient|qc)\.(invalidate|refetch)Queries\(/.test(line);
        const returnsAll = /\breturn\s+Promise\.all\(\[\s*$/.test(line) && /(invalidate|refetch)Queries/.test(lines[i + 1] ?? '');
        if (returnsInvalidate || arrowInvalidate || returnsAll) {
          offenders.push(`${file.slice(root.length + 1)}:${i + 1}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});
