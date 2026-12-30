import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ProfileClaimsView } from '@/hooks/cohort-profiles/cohort-profiles-api';

type GetResult = { data: ProfileClaimsView };

const st = vi.hoisted(() => ({
  get: vi.fn<(url: string) => Promise<GetResult>>(),
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (url: string) => st.get(url) },
}));

import CountriesManager from '@/pages/settings/CountriesManager';

const claims: ProfileClaimsView = {
  profile: { profile_key: 'ke-pilot', version: 4 },
  cells: [
    { dimension: 'country', subject: 'KE', label: 'Kenya', status: 'EVIDENCED' },
    { dimension: 'country', subject: 'GH', label: 'Ghana', status: 'UNAVAILABLE' },
    { dimension: 'locale', subject: 'sw', label: 'Swahili', status: 'EVIDENCED' },
  ],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><CountriesManager /></MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  st.get.mockReset();
  st.get.mockResolvedValue({ data: claims });
});
afterEach(() => vi.restoreAllMocks());

describe('CountriesManager', () => {
  it('reads GET /profile/claims and lists the country cells, sorted by name, with currency, phone code and status', async () => {
    renderPage();
    const table = await screen.findByRole('table', { name: /Countries \(1 of 2 evidenced\)/ });
    expect(st.get).toHaveBeenCalledWith('/profile/claims');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual(['Ghana', 'Kenya']);
    expect(rows[1]).toHaveTextContent('KE');
    expect(rows[1]).toHaveTextContent('KES');
    expect(rows[1]).toHaveTextContent('+254');
    expect(rows[1]).toHaveTextContent('Evidenced');
    expect(rows[0]).toHaveTextContent('GHS');
    expect(rows[0]).toHaveTextContent('Not yet available');
    expect(screen.queryByText('Swahili')).toBeNull();
    expect(screen.getByText('Release profile ke-pilot, version 4.')).toBeInTheDocument();
  });

  it('offers no add, enable or request control (read-only) and says it is online-only', async () => {
    renderPage();
    await screen.findByRole('table');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('note')).toHaveTextContent('This view is online-only');
  });

  it('shows a loading status while the claims read is pending', () => {
    st.get.mockReturnValue(new Promise<GetResult>(() => undefined));
    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading country evidence');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('a 403 on the claims read shows access denied with no retry and no table', async () => {
    st.get.mockRejectedValue({ response: { status: 403 } });
    renderPage();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Access denied');
    expect(within(alert).queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('a 503 shows a retryable "Temporarily unavailable" failure', async () => {
    st.get.mockRejectedValue({ response: { status: 503 } });
    renderPage();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Temporarily unavailable');
    expect(within(alert).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('says no country is available when the profile carries no country cell', async () => {
    st.get.mockResolvedValue({ data: { profile: null, cells: [] } });
    renderPage();
    expect(await screen.findByText('No country cells')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('offline: shows only the offline notice and makes no request', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderPage();
    expect(screen.getByRole('note')).toHaveTextContent('You are offline');
    expect(screen.queryByRole('table')).toBeNull();
    expect(st.get).not.toHaveBeenCalled();
  });
});
