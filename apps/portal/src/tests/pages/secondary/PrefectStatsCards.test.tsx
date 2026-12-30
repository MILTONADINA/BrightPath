import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import { PrefectStatsCards } from '@/pages/secondary/PrefectStatsCards';
import type { PrefectBoardMember, PrefectDutyAssignment } from '@/lib/api/institution';

const prefect = (id: string, category: PrefectBoardMember['category']): PrefectBoardMember => ({
  id, tenant_id: 't1', academic_year_id: 'ay1', student_id: `s-${id}`, position: 'Prefect', category,
  appointed_date: '2026-01-10', is_active: true, created_at: '2026-01-10',
});
const duty = (id: string): PrefectDutyAssignment => ({
  id, tenant_id: 't1', prefect_id: 'p1', duty_date: '2026-01-12', duty_type: 'gate', is_completed: false, created_at: '2026-01-10',
});
const tileValue = (label: string) => screen.getByText(label).closest('[data-testid="card"]')?.querySelector('[data-testid="cardcontent"]')?.textContent;

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrefectStatsCards', () => {
  it('counts total, school and house prefects and this week\'s duties', () => {
    wrap(
      <PrefectStatsCards
        prefects={[prefect('p1', 'school'), prefect('p2', 'school'), prefect('p3', 'house'), prefect('p4', 'class'), prefect('p5', 'house'), prefect('p6', 'department')]}
        dutyRoster={[duty('d1'), duty('d2'), duty('d3')]}
      />,
    );
    expect(tileValue('Total Prefects')).toBe('6');
    expect(tileValue('School Prefects')).toBe('2');
    expect(tileValue('House Prefects')).toBe('2');
    expect(tileValue('Duties This Week')).toBe('3');
  });

  it('shows zero in every tile when prefects and roster are undefined', () => {
    wrap(<PrefectStatsCards prefects={undefined} dutyRoster={undefined} />);
    for (const label of ['Total Prefects', 'School Prefects', 'House Prefects', 'Duties This Week']) {
      expect(tileValue(label)).toBe('0');
    }
  });
});
