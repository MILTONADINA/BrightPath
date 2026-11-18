/**
 * US-49.3 (BP-BLUEPRINT-0728-AC-001) portal journey: geography is coarse,
 * consented and cohort-protected. Unsupported precision is refused, the
 * minimum cohort applies, and a suppressed projection never creates chapter
 * membership, a precise-person map or a chapter implementation claim.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import GeographyView from '@/pages/alumni/outcomes/GeographyView';
import { authAdmin, envelopeError, geographyFixture, renderWithProviders } from './outcome-test-utils';

const auth = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.current }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import { backendApi } from '@/lib/api/backendApi';
const get = backendApi.get as unknown as ReturnType<typeof vi.fn>;

const pendingChapter = {
  id: '55555555-5555-4555-8555-555555555555', name: 'Diaspora UK', region_level: 'COUNTRY', region_code: 'GB',
  international: true, state: 'PENDING_APPROVAL', implementation: 'NOT_ACTIVE', inferred_members: 0, wire_authority: false,
};

function route(geo: unknown) {
  get.mockImplementation((url: string) => {
    if (url === '/alumni/outcomes/geography') {
      return geo instanceof Error ? Promise.reject(geo) : Promise.resolve({ data: geo });
    }
    return Promise.resolve({ data: { data: [pendingChapter], next_cursor: null } });
  });
}

beforeEach(() => {
  auth.current = authAdmin;
  vi.clearAllMocks();
});

describe('US-49.3 geography is coarse, consented and cohort-protected', () => {
  it('a suppressed projection shows no region, no map and leaves the chapter Not active with no members', async () => {
    route(geographyFixture({ total: null, regions: [] }));
    const { container } = renderWithProviders(<GeographyView />);
    expect(await screen.findByTestId('geography-suppressed')).toHaveTextContent('Hidden: fewer than 10');
    const card = await screen.findByTestId('alumni-chapter-card');
    expect(card).toHaveAttribute('data-state', 'not-active');
    expect(within(card).getByText(/No members are inferred/)).toBeInTheDocument();
    expect(container.querySelector('canvas, img, .leaflet-container')).toBeNull();
  });

  it('an unsupported precision is refused by code and still draws nothing', async () => {
    route(envelopeError('ALUMNI.GEOGRAPHY.PRECISION_REFUSED', { requested_level: 'PRECISE' }));
    renderWithProviders(<GeographyView />);
    expect(await screen.findByText(/That location precision is not available/)).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: /Alumni by/ })).not.toBeInTheDocument();
  });

  it('a too-small cohort is hidden by code', async () => {
    route(envelopeError('ALUMNI.COHORT.TOO_SMALL'));
    renderWithProviders(<GeographyView />);
    expect(await screen.findByText(/Hidden: fewer than 10 people in this selection/)).toBeInTheDocument();
  });

  it('a disclosed projection is a coarse text table with suppressed regions greyed', async () => {
    route(geographyFixture());
    renderWithProviders(<GeographyView />);
    const table = await screen.findByRole('table', { name: /Alumni by country \(coarse, consented\)/ });
    expect(within(table).getByRole('row', { name: /TZ/ })).toHaveAttribute('data-suppressed', 'true');
    expect(within(table).getByRole('row', { name: /UG/ })).toHaveTextContent('25');
  });
});
