import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TransportRoutesList } from '@/pages/admin/TransportRoutesList';
import { backendApi } from '@/lib/api/backendApi';
import { fetchTransportRoutes } from '@/lib/api/transport';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn() } }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

// INV-CONTRACT-004, INV-TRUTH-002: exercise the real API mapper and renderer.
// The count is active assignments with non-deleted students, per
// backend/src/transport/transport-routes-read.helper.ts:24-25.
describe('transport route occupancy contract', () => {
  it.each([
    { count: 20, capacity: 20, label: '20/20', color: 'error' },
    { count: 7, capacity: 20, label: '7/20', color: 'secondary' },
    { count: 0, capacity: 20, label: '0/20', color: 'secondary' },
    { count: undefined, capacity: 20, label: '—/20', color: 'secondary' },
  ])('renders $label from the backend count with $color status', async ({ count, capacity, label, color }) => {
    vi.mocked(backendApi.get).mockResolvedValue({ data: {
      data: [{
        id: 'route-1', tenant_id: 'tenant-1', organization_id: 'school-1',
        route_name: 'North', capacity, is_active: true,
        created_at: '2026-10-16T00:00:00Z', updated_at: '2026-10-16T00:00:00Z',
        route_stops: [],
        ...(count === undefined ? {} : { _count: { transport_assignments: count } }),
      }],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    } });
    const routes = await fetchTransportRoutes();
    expect(routes[0].current_passengers).toBe(count);
    render(<TransportRoutesList
      routes={routes} isLoading={false} stats={undefined}
      onViewStops={vi.fn()} onAssignStudents={vi.fn()} onEditRoute={vi.fn()}
      onDeleteRoute={vi.fn()} onToggleActive={vi.fn()}
    />);
    const badge = screen.getByText(label).closest('.MuiChip-root');
    expect(badge).toHaveClass(color === 'error' ? 'MuiChip-colorError' : 'MuiChip-colorSecondary');
  });
});
