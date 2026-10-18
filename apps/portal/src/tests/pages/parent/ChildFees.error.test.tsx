import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// F-027: when the children/invoices query errors, the page must render a real
// error state (with a retry affordance) instead of an empty "no fees" UI.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1', isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useStudents', () => ({
  // simulate a failed children query
  useChildrenForParent: () => ({ data: undefined, isLoading: false, error: new Error('boom'), refetch: vi.fn() }),
}));

// getChildInvoices / getChildPayments exist only as a RUNTIME augmentation
// (communication.ts Object.assign's them onto the core service behind a
// side-effect import), so TypeScript cannot see them and every call site was
// unchecked. The page now uses the declared members.
vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: { getStudentInvoices: vi.fn(), getStudentPayments: vi.fn() },
}));
vi.mock('@/lib/utils', () => ({ formatCurrency: (n: number) => String(n) }));

import ChildFees from '@/pages/parent/ChildFees';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('ChildFees error state (F-027)', () => {
  it('shows a retry button when the children query errors', () => {
    wrap(<ChildFees />);
    // ErrorState renders a "Retry" button (translated label falls back to literal in tests)
    expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy();
  });
});
