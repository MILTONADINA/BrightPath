import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => <div data-testid="alert" data-variant={variant} {...props}>{children}</div>,
  AlertTitle: ({ children }: any) => <div data-testid="alert-title">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

import { DependencyConflictChecker } from '@/components/owner/DependencyConflictChecker';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('DependencyConflictChecker', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders nothing when no conflicts or dependencies', () => {
    const { container } = wrap(
      <DependencyConflictChecker
        selectedFeatures={['messaging']}
        availableFeatures={['messaging', 'analytics']}
        currentTier="professional"
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders no alert at all when nothing is selected, even on the starter tier', () => {
    const { container } = wrap(
      <DependencyConflictChecker
        selectedFeatures={[]}
        availableFeatures={[]}
        currentTier="starter"
      />
    );
    expect(container.firstChild).toBeNull();
    expect(screen.queryByText('Missing Dependencies')).not.toBeInTheDocument();
  });

  it('shows Missing Dependencies alert when a dependency is missing', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['whatsapp']}
        availableFeatures={['messaging', 'whatsapp']}
        currentTier="professional"
      />
    );
    expect(screen.getByText('Missing Dependencies')).toBeTruthy();
  });

  it('shows feature dependency description', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['whatsapp']}
        availableFeatures={['messaging', 'whatsapp']}
        currentTier="professional"
      />
    );
    expect(screen.getByText(/requires/)).toBeTruthy();
  });

  it('shows conflict alert for tier-restricted feature on free tier', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['api_access']}
        availableFeatures={['api_access']}
        currentTier="free"
      />
    );
    expect(screen.getByText('Conflict')).toBeTruthy();
  });

  it('shows tier restriction reason text', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['api_access']}
        availableFeatures={['api_access']}
        currentTier="free"
      />
    );
    expect(screen.getByText(/Not available on free tier/)).toBeTruthy();
  });

  it('shows blocking issues alert when errors exist', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['api_access']}
        availableFeatures={['api_access']}
        currentTier="free"
      />
    );
    expect(screen.getByText(/Cannot save with unresolved blocking issues/)).toBeTruthy();
  });

  it('shows multiple conflict alerts for multiple restricted features', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['api_access', 'custom_reports']}
        availableFeatures={['api_access', 'custom_reports']}
        currentTier="free"
      />
    );
    const alerts = screen.getAllByTestId('alert');
    expect(alerts.length).toBeGreaterThan(1);
  });

  it('shows whatsapp sms conflict when both are selected', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['whatsapp', 'sms_only_mode', 'messaging']}
        availableFeatures={['whatsapp', 'sms_only_mode', 'messaging']}
        currentTier="professional"
      />
    );
    expect(screen.getByText(/Cannot enable WhatsApp with SMS-only mode/)).toBeTruthy();
  });

  it('renders badge for dependency availability', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['whatsapp']}
        availableFeatures={['messaging', 'whatsapp']}
        currentTier="professional"
      />
    );
    expect(screen.getByTestId('badge')).toBeTruthy();
  });

  it('shows enable to continue badge when dependency is available', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['whatsapp']}
        availableFeatures={['messaging', 'whatsapp']}
        currentTier="professional"
      />
    );
    expect(screen.getByText('Enable to continue')).toBeTruthy();
  });

  it('shows not available badge when dependency is unavailable', () => {
    wrap(
      <DependencyConflictChecker
        selectedFeatures={['whatsapp']}
        availableFeatures={['whatsapp']}
        currentTier="professional"
      />
    );
    expect(screen.getByText('Not available')).toBeTruthy();
  });
});
