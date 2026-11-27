import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const accessState = vi.hoisted(() => ({
  feature: {
    hasAccess: false,
    isLoading: false,
    error: null as Error | null,
    isKnown: true,
    refetch: vi.fn(),
  },
}));

vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({
    hasPlan: vi.fn().mockReturnValue(false),
    planCatalog: { tier_name: 'Free' },
    isLoading: false,
    error: null,
    isKnown: true,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/hooks/usePlanGating', () => ({
  useFeatureAccess: () => accessState.feature,
}));

vi.mock('@/lib/features/featureRegistry', () => ({
  getFeature: () => ({ label: 'Analytics', description: 'Advanced analytics for your school.' }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="plan-gate-card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} {...props}>
      {children}
    </button>
  ),
}));

import { PlanGate } from '@/components/auth/PlanGate';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('PlanGate', () => {
  beforeEach(() => {
    Object.assign(accessState.feature, {
      hasAccess: false,
      isLoading: false,
      error: null,
      isKnown: true,
    });
  });

  it('renders children when no featureKey or plan is specified (open access)', () => {
    // Need to override useEntitlements to grant access via hasPlan for this case
    const { getByText } = wrap(
      <PlanGate>
        <span>Accessible Content</span>
      </PlanGate>
    );
    expect(getByText('Accessible Content')).toBeTruthy();
  });

  it('renders upgrade card when feature access is denied', () => {
    const { getByTestId } = wrap(
      <PlanGate featureKey="analytics">
        <span>Premium Content</span>
      </PlanGate>
    );
    expect(getByTestId('plan-gate-card')).toBeTruthy();
  });

  it('does not render children when feature access is denied', () => {
    const { queryByText } = wrap(
      <PlanGate featureKey="analytics">
        <span>Premium Content</span>
      </PlanGate>
    );
    expect(queryByText('Premium Content')).toBeNull();
  });

  it('renders the feature name in upgrade card', () => {
    const { getByText } = wrap(
      <PlanGate featureKey="analytics">
        <span>Content</span>
      </PlanGate>
    );
    expect(getByText('Analytics')).toBeTruthy();
  });

  it('renders the feature description', () => {
    const { getByText } = wrap(
      <PlanGate featureKey="analytics">
        <span>Content</span>
      </PlanGate>
    );
    expect(getByText('Advanced analytics for your school.')).toBeTruthy();
  });

  it('renders custom featureName when provided', () => {
    const { getByText } = wrap(
      <PlanGate featureKey="analytics" featureName="Custom Feature Name">
        <span>Content</span>
      </PlanGate>
    );
    expect(getByText('Custom Feature Name')).toBeTruthy();
  });

  it('renders custom featureDescription when provided', () => {
    const { getByText } = wrap(
      <PlanGate featureKey="analytics" featureDescription="Custom description here">
        <span>Content</span>
      </PlanGate>
    );
    expect(getByText('Custom description here')).toBeTruthy();
  });

  it('renders Request Upgrade button', () => {
    const { getByText } = wrap(
      <PlanGate featureKey="analytics">
        <span>Content</span>
      </PlanGate>
    );
    expect(getByText('Request Upgrade')).toBeTruthy();
  });

  it('renders Contact Sales button', () => {
    const { getByText } = wrap(
      <PlanGate featureKey="analytics">
        <span>Content</span>
      </PlanGate>
    );
    expect(getByText('Contact Sales')).toBeTruthy();
  });

  it('renders custom fallback when provided and access is denied', () => {
    const { getByText } = wrap(
      <PlanGate featureKey="analytics" fallback={<span>Custom Fallback</span>}>
        <span>Premium Content</span>
      </PlanGate>
    );
    expect(getByText('Custom Fallback')).toBeTruthy();
  });

  it('shows plan tier name in the card body', () => {
    const { getByText } = wrap(
      <PlanGate featureKey="analytics">
        <span>Content</span>
      </PlanGate>
    );
    expect(getByText(/Free/)).toBeTruthy();
  });

  it('renders "Available on" plan description', () => {
    const { getByText } = wrap(
      <PlanGate featureKey="analytics">
        <span>Content</span>
      </PlanGate>
    );
    expect(getByText(/Available on/)).toBeTruthy();
  });

  it('renders authoritative unknown access as unavailable, not as an upgrade claim', () => {
    accessState.feature.isKnown = false;
    wrap(
      <PlanGate featureKey="analytics">
        <span>Premium Content</span>
      </PlanGate>
    );

    expect(screen.getByText('Feature access unavailable')).toBeTruthy();
    expect(screen.queryByText('Request Upgrade')).toBeNull();
    expect(screen.queryByText(/Available on/)).toBeNull();
  });
});
