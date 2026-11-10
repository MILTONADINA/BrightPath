/**
 * Feature 38 row US-38.2 (BP-TRANSPORT-ROUTE-001). D4 anchor: the draft shows
 * stops and times only, published versions are listed newest first and keep
 * their own stops, and publish carries one intent id.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { RouteVersionsDialog } from './custody/RouteVersionsDialog';

const ROUTE = '22222222-2222-4222-8222-222222222222';

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const page = (versions: number[]) => ({
  data: {
    data: versions.map((v) => ({
      routeId: ROUTE,
      state: 'published',
      version: v,
      publishedAt: '2026-10-12T06:00:00.000Z',
      stops: [{ order: 1, label: v === 1 ? 'Market gate' : 'Clinic corner', pickupTime: '06:40', dropoffTime: null }],
      replayed: false,
    })),
    meta: { limit: 25, nextBeforeVersion: null },
    draft: {
      routeId: ROUTE,
      state: 'draft',
      stops: [{ order: 1, label: 'Clinic corner', pickupTime: '06:45', dropoffTime: '15:00' }],
      learners: [],
      ridersEnrolled: 0,
    },
  },
});

describe('BPA-TRANSPORT D4', () => {
  beforeEach(() => { api.get.mockReset(); api.post.mockReset(); });

  it('BP-TRANSPORT-ROUTE-AC-001: draft reveals no learner locations; versions preserve assigned-trip history', async () => {
    api.get.mockResolvedValueOnce(page([2, 1]));
    wrap(<RouteVersionsDialog routeId={ROUTE} routeName="North loop" open onClose={() => {}} />);

    const draft = await screen.findByTestId('route-draft');
    expect(draft.textContent).toContain('shows no learner and enrolls no rider');
    expect(draft.textContent).toContain('Clinic corner (pickup 06:45, drop-off 15:00)');
    expect(draft.textContent).not.toMatch(/address|learner:|student/i);

    // Both versions stay listed with their own stops: earlier trips keep version 1.
    expect(screen.getByTestId('route-version-2').textContent).toContain('Clinic corner');
    expect(screen.getByTestId('route-version-1').textContent).toContain('Market gate');
    expect(screen.getByTestId('route-history').textContent).toContain('keep the version they were assigned');
    expect(api.get).toHaveBeenCalledWith(`/transport/routes/${ROUTE}/versions`, { params: { limit: '25' } });
  });
});

describe('US-38.2 route publish and version history', () => {
  beforeEach(() => { api.get.mockReset(); api.post.mockReset(); });

  it('publishes with an intent id and refreshes the history', async () => {
    api.get.mockResolvedValueOnce(page([1])).mockResolvedValueOnce(page([2, 1]));
    api.post.mockResolvedValueOnce({ data: { routeId: ROUTE, state: 'published', version: 2, publishedAt: '2026-10-13T06:00:00.000Z', stops: [], replayed: false } });
    wrap(<RouteVersionsDialog routeId={ROUTE} routeName="North loop" open onClose={() => {}} />);
    await screen.findByTestId('route-version-1');

    fireEvent.click(screen.getByRole('button', { name: 'Publish new version' }));
    await screen.findByTestId('route-version-2');
    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe(`/transport/routes/${ROUTE}/publish`);
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('shows the manual procedure when publication is unconfirmed', async () => {
    api.get.mockResolvedValueOnce(page([1]));
    api.post.mockRejectedValueOnce(new Error('Network Error'));
    wrap(<RouteVersionsDialog routeId={ROUTE} routeName="North loop" open onClose={() => {}} />);
    await screen.findByTestId('route-version-1');
    fireEvent.click(screen.getByRole('button', { name: 'Publish new version' }));
    await waitFor(() => expect(screen.getByTestId('transport-manual-procedure')).toBeTruthy());
  });
});
