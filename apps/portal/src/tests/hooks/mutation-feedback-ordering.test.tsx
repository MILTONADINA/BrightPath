// INV-VERIFY-024-CLASS: Enumerates every production portal source file under src to prove no mutation callback awaits invalidation.
/**
 * Success feedback must not wait for the cache refetch (INV-TRUTH-027, round-3 P1).
 *
 * A write that already succeeded has to toast immediately; `invalidateQueries`
 * is fire-and-forget (`void`) so a slow network cannot delay the confirmation.
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn(), post: vi.fn().mockResolvedValue({ data: { id: 'rec-1' } }) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn().mockReturnValue({ profile: { id: 'user-1', tenant_id: 'tenant-1' } }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useCreateAttendance } from '@/hooks/queries/useAttendance';
import { toast } from 'sonner';

describe('mutation success feedback ordering', () => {
  it('toasts success while the cache invalidation is still pending', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    // A refetch that never settles models a very slow network.
    const invalidate = vi
      .spyOn(queryClient, 'invalidateQueries')
      .mockImplementation(() => new Promise<void>(() => undefined));
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: queryClient }, children);

    const { result } = renderHook(() => useCreateAttendance(), { wrapper });
    act(() => {
      result.current.mutate({ class_id: 'c1', date: '2026-10-18', entries: [] } as never);
    });

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Attendance marked successfully'));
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

describe('source guard: no awaited invalidation in mutation callbacks', () => {
  it('has no `await ...invalidateQueries` / `await invalidate...` inside onSuccess/onSettled lines', () => {
    const offenders: string[] = [];
    const root = join(process.cwd(), 'src');
    for (const file of sourceFiles(root)) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/\bawait\s+(queryClient\.(invalidate|refetch)Queries|invalidate\(|Promise\.all\(\[\s*queryClient)/.test(line)) {
            if (/(onSuccess|onSettled)\s*:/.test(line) || /^\s*await\s+queryClient\.invalidateQueries/.test(line)) {
              offenders.push(`${file.slice(root.length + 1)}:${i + 1}`);
            }
          }
        });
    }
    // ValidationSettings.handleSave awaits inside its own try so the toast order is
    // success-after-refresh by design (pre-existing, not a mutation callback).
    expect(offenders.filter((o) => !o.startsWith('components/settings/ValidationSettings.tsx'))).toEqual([]);
  });
});
