import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/onboarding/TourOverlay', () => ({
  TourOverlay: (props: { visible: boolean }) => <div data-testid="TourOverlay" data-visible={String(props.visible)} />
}));

vi.mock('@/components/onboarding/TourStep', () => ({
  TourStepPopover: (props: { title: string }) => <div data-testid="TourStepPopover">{props.title}</div>
}));

import { TourProvider, useTour } from '@/components/onboarding/TourProvider';
import { allTours } from '@/tours';

function StartButton({ tourId }: { tourId: string }) {
  const { startTour, isActive } = useTour();
  return <button onClick={() => startTour(tourId)}>{isActive ? 'active' : 'start'}</button>;
}

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TourProvider', () => {
  it('renders its children with a hidden overlay and no step until a tour starts on a non-tour route', () => {
    wrap(<TourProvider><span>content</span></TourProvider>);
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(screen.getByTestId('TourOverlay')).toHaveAttribute('data-visible', 'false');
    expect(screen.queryByTestId('TourStepPopover')).toBeNull();
  });

  it('startTour activates the tour and shows its first step', () => {
    const tour = allTours[0];
    wrap(<TourProvider><StartButton tourId={tour.id} /></TourProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'start' }));
    expect(screen.getByRole('button', { name: 'active' })).toBeInTheDocument();
    expect(screen.getByTestId('TourOverlay')).toHaveAttribute('data-visible', 'true');
    expect(screen.getByTestId('TourStepPopover')).toHaveTextContent(tour.steps[0].title);
  });
});
