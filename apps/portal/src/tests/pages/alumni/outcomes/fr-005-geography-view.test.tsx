/**
 * FR-005 (BP-BLUEPRINT-0728-001): only consented, coarsened geography is
 * used; a precise-person map is refused; minimum-cohort controls apply to
 * every projection. Portal side: a text table of coarse regions, no map and
 * no person markers, suppressed regions greyed with text, refusal by code.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, within, waitFor } from '@testing-library/react';
import GeographyView from '@/pages/alumni/outcomes/GeographyView';
import { authAdmin, envelopeError, geographyFixture, ORG, renderWithProviders } from './outcome-test-utils';

const auth = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.current }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import { backendApi } from '@/lib/api/backendApi';
const get = backendApi.get as unknown as ReturnType<typeof vi.fn>;

function route(geo: unknown, chapters: unknown = { data: [], next_cursor: null }) {
  get.mockImplementation((url: string) => {
    if (url === '/alumni/outcomes/geography') {
      return geo instanceof Error ? Promise.reject(geo) : Promise.resolve({ data: geo });
    }
    return Promise.resolve({ data: chapters });
  });
}

beforeEach(() => {
  auth.current = authAdmin;
  online.value = true;
  vi.clearAllMocks();
});

describe('FR-005 coarse, consented geography', () => {
  it('renders coarse regions as a text table with no map and no person markers', async () => {
    route(geographyFixture());
    const { container } = renderWithProviders(<GeographyView />);
    const table = await screen.findByRole('table', { name: /Alumni by country/ });
    expect(within(table).getByRole('row', { name: /KE/ })).toHaveTextContent('90');
    expect(screen.getByText(/120 consenting alumni in this selection/)).toBeInTheDocument();
    expect(container.querySelector('svg[data-map], canvas, img, .leaflet-container')).toBeNull();
    expect(screen.queryByText(/marker/i)).not.toBeInTheDocument();
  });

  it('greys a suppressed region and says so in text', async () => {
    route(geographyFixture());
    renderWithProviders(<GeographyView />);
    const row = await screen.findByRole('row', { name: /TZ/ });
    expect(row).toHaveAttribute('data-suppressed', 'true');
    expect(row).toHaveTextContent('Hidden (fewer than 10 people)');
  });

  it('a projection whose own total is below the minimum shows no region and no chapter membership', async () => {
    route(geographyFixture({ total: null, regions: [] }));
    renderWithProviders(<GeographyView />);
    expect(await screen.findByTestId('geography-suppressed')).toHaveTextContent('No chapter membership is created from it.');
    expect(screen.queryByRole('table', { name: /Alumni by/ })).not.toBeInTheDocument();
  });

  it('offers only country and region levels and requests the coarse level with the school scope', async () => {
    route(geographyFixture());
    renderWithProviders(<GeographyView />);
    await screen.findByRole('table', { name: /Alumni by country/ });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Level/ }));
    const options = within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Country', 'Region (state or province)']);
    const geoCall = get.mock.calls.find(([url]) => url === '/alumni/outcomes/geography');
    expect(geoCall?.[1].params).toEqual({ organization_id: ORG, level: 'COUNTRY' });
  });

  it('a precision refusal is shown by its code', async () => {
    route(envelopeError('ALUMNI.GEOGRAPHY.PRECISION_REFUSED'));
    renderWithProviders(<GeographyView />);
    expect(await screen.findByText(/That location precision is not available/)).toBeInTheDocument();
  });

  it('a combined filter is sent only when applied', async () => {
    route(geographyFixture());
    renderWithProviders(<GeographyView />);
    await screen.findByRole('table', { name: /Alumni by country/ });
    fireEvent.change(screen.getByLabelText(/Combined filter/), { target: { value: 'industry:mining' } });
    const before = get.mock.calls.filter(([u]) => u === '/alumni/outcomes/geography').length;
    expect(before).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Apply filter' }));
    await waitFor(() => {
      const calls = get.mock.calls.filter(([u]) => u === '/alumni/outcomes/geography');
      expect(calls.slice(-1)[0]?.[1].params.filter_key).toBe('industry:mining');
    });
  });

  it('offline and disabled states are distinct and nothing is fetched offline', async () => {
    online.value = false;
    const off = renderWithProviders(<GeographyView />);
    expect(screen.getAllByText(/Nothing is saved locally/).length).toBeGreaterThan(0);
    expect(get).not.toHaveBeenCalled();
    off.unmount();
    online.value = true;
    route(envelopeError('RELEASE.OPERATION.DISABLED'));
    renderWithProviders(<GeographyView />);
    expect((await screen.findAllByText('Not available in this release')).length).toBeGreaterThan(0);
  });
});
