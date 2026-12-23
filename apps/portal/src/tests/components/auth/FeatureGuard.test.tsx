import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

type EntitlementsState = { isLoading: boolean; error: unknown; isKnown: boolean | undefined };

const ent = vi.hoisted(() => ({
  state: { isLoading: false, error: null, isKnown: true } as EntitlementsState,
  hasFeature: vi.fn<(feature: string) => Promise<boolean>>(),
  refetch: vi.fn(),
}));

vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({
    isLoading: ent.state.isLoading,
    error: ent.state.error,
    isKnown: ent.state.isKnown,
    hasFeature: ent.hasFeature,
    refetch: ent.refetch,
  }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { FeatureGuard } from '@/components/auth/FeatureGuard';

beforeEach(() => {
  ent.state = { isLoading: false, error: null, isKnown: true };
  ent.hasFeature.mockReset();
  ent.refetch.mockReset();
});

describe('FeatureGuard', () => {
  it('renders the children only after the entitlement for the named feature is confirmed', async () => {
    ent.hasFeature.mockResolvedValue(true);
    render(<FeatureGuard feature="attendance"><span>content</span></FeatureGuard>);
    expect(await screen.findByText('content')).toBeInTheDocument();
    expect(ent.hasFeature).toHaveBeenCalledWith('attendance');
  });

  it('hides the feature (renders nothing) when the tenant lacks the entitlement and no fallback is given', async () => {
    ent.hasFeature.mockResolvedValue(false);
    const { container } = render(<FeatureGuard feature="attendance"><span>content</span></FeatureGuard>);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(screen.queryByText('content')).toBeNull();
  });

  it('renders the fallback instead of the children when the entitlement is missing', async () => {
    ent.hasFeature.mockResolvedValue(false);
    render(<FeatureGuard feature="attendance" fallback={<span>upgrade</span>}><span>content</span></FeatureGuard>);
    expect(await screen.findByText('upgrade')).toBeInTheDocument();
    expect(screen.queryByText('content')).toBeNull();
  });

  it('shows a progress indicator, not the children, while entitlements load', () => {
    ent.state.isLoading = true;
    ent.hasFeature.mockResolvedValue(true);
    render(<FeatureGuard feature="attendance"><span>content</span></FeatureGuard>);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('content')).toBeNull();
  });

  it('fails closed with a retryable error when the entitlement state is unknown', async () => {
    ent.state.isKnown = false;
    ent.hasFeature.mockResolvedValue(true);
    render(<FeatureGuard feature="attendance"><span>content</span></FeatureGuard>);
    expect(await screen.findByText('Feature access unavailable')).toBeInTheDocument();
    expect(screen.queryByText('content')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(ent.refetch).toHaveBeenCalledTimes(1);
  });

  it('fails closed when the access check itself throws', async () => {
    ent.hasFeature.mockRejectedValue(new Error('entitlements read failed'));
    render(<FeatureGuard feature="attendance"><span>content</span></FeatureGuard>);
    expect(await screen.findByText('Feature access unavailable')).toBeInTheDocument();
    expect(screen.queryByText('content')).toBeNull();
  });
});
