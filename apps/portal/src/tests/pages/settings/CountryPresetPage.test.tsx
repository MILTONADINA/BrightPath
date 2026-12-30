import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ProfileClaimsView } from '@/hooks/cohort-profiles/cohort-profiles-api';
import type { DetailedCountryPreset } from '@/lib/api/tenant/billing';

type GetResult = { data: ProfileClaimsView };

const st = vi.hoisted(() => ({
  get: vi.fn<(url: string) => Promise<GetResult>>(),
  presetTenantIds: [] as (string | undefined)[],
  preset: {
    preset: null as DetailedCountryPreset | null,
    isLoading: false,
    error: null as unknown,
    reload: vi.fn<() => Promise<void>>(),
  },
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (url: string) => st.get(url) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 'tenant-ke-1' } }),
}));
vi.mock('@/hooks/useCountryPreset', () => ({
  useCountryPreset: (tenantId?: string) => {
    st.presetTenantIds.push(tenantId);
    return st.preset;
  },
}));
// The feature-11 card has its own tests; here it only has to be present first.
vi.mock('@/features/country-profiles/CountryProfileCard', () => ({
  CountryProfileCard: () => <section aria-label="Country profile">country profile card</section>,
}));

import CountryPresetPage from '@/pages/settings/CountryPresetPage';

const kenya: DetailedCountryPreset = {
  id: 'preset-ke', country_code: 'ke', name: 'Kenya CBC', country_name: 'Kenya', currency: 'KES',
  timezone: 'Africa/Nairobi', language: 'sw', grading_system: 'CBC rubric', formats: { date: 'DD/MM/YYYY' },
};
const claims: ProfileClaimsView = {
  profile: { profile_key: 'ke-pilot', version: 2 },
  cells: [
    { dimension: 'country', subject: 'KE', label: 'Kenya', status: 'EVIDENCED' },
    { dimension: 'preset', subject: 'preset-ke', label: 'Kenya CBC', status: 'EVIDENCED' },
    { dimension: 'provider', subject: 'mpesa', label: 'M-Pesa', status: 'UNAVAILABLE' },
    { dimension: 'provider', subject: 'africastalking', label: "Africa's Talking", status: 'EVIDENCED' },
  ],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><CountryPresetPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

function detail(label: string): HTMLElement {
  const term = screen.getByText(label, { selector: 'dt' });
  const row = term.parentElement;
  if (!row) throw new Error(`no row for ${label}`);
  return row;
}

async function failureAlert(title: string): Promise<HTMLElement> {
  const alert = (await screen.findByText(title)).closest('[role="alert"]');
  if (!(alert instanceof HTMLElement)) throw new Error(`no alert titled ${title}`);
  return alert;
}

beforeEach(() => {
  st.get.mockReset();
  st.get.mockResolvedValue({ data: claims });
  st.presetTenantIds = [];
  st.preset.preset = kenya;
  st.preset.isLoading = false;
  st.preset.error = null;
  st.preset.reload.mockReset();
  st.preset.reload.mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('CountryPresetPage', () => {
  it("loads the signed-in tenant's preset and the profile claims", async () => {
    renderPage();
    await screen.findByRole('region', { name: 'Country preset' });
    expect(st.presetTenantIds[0]).toBe('tenant-ke-1');
    expect(st.get).toHaveBeenCalledWith('/profile/claims');
    expect(screen.getByRole('heading', { level: 1, name: 'Country settings' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Country profile' })).toBeInTheDocument();
  });

  it('shows each preset value with its evidence status', async () => {
    renderPage();
    await screen.findByRole('region', { name: 'Country preset' });
    expect(detail('Country')).toHaveTextContent('Kenya (KE)');
    expect(detail('Country')).toHaveTextContent('Evidenced');
    expect(detail('Preset')).toHaveTextContent('Kenya CBC');
    expect(detail('Preset')).toHaveTextContent('Evidenced');
    expect(detail('Language')).toHaveTextContent('sw');
    expect(detail('Language')).toHaveTextContent('Not yet available');
    expect(detail('Currency')).toHaveTextContent('KES');
    expect(detail('Time zone')).toHaveTextContent('Africa/Nairobi');
    expect(detail('Date format')).toHaveTextContent('DD/MM/YYYY');
    expect(detail('Grading system')).toHaveTextContent('CBC rubric');
    expect(screen.getByText('Release profile ke-pilot, version 2.')).toBeInTheDocument();
  });

  it('lists every provider cell with its status and offers no control', async () => {
    renderPage();
    const table = await screen.findByRole('table', { name: /Providers \(1 of 2 evidenced\)/ });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual(["Africa's Talking", 'M-Pesa']);
    expect(rows[1]).toHaveTextContent('Not yet available');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows "Not specified" for missing preset values and an unavailable language', async () => {
    st.preset.preset = { ...kenya, language: undefined, grading_system: undefined, currency: '' };
    renderPage();
    await screen.findByRole('region', { name: 'Country preset' });
    expect(detail('Language')).toHaveTextContent('Not specified');
    expect(detail('Language')).toHaveTextContent('Not yet available');
    expect(detail('Currency')).toHaveTextContent('Not specified');
    expect(detail('Grading system')).toHaveTextContent('Not specified');
  });

  it('shows the empty state when the organisation has no preset', async () => {
    st.preset.preset = null;
    renderPage();
    expect(await screen.findByText('No country preset configured')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Country preset' })).toBeNull();
  });

  it('shows a preset loading status once evidence is ready', async () => {
    st.preset.isLoading = true;
    renderPage();
    expect(await screen.findByText('Loading country preset')).toBeInTheDocument();
  });

  it('a failed preset read is a retryable failure that calls reload', async () => {
    st.preset.error = { response: { status: 500 } };
    renderPage();
    const alert = await failureAlert('Could not load');
    expect(alert).toHaveTextContent('Nothing is shown as healthy or available.');
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(st.preset.reload).toHaveBeenCalledTimes(1);
  });

  it('a denied preset read shows access denied, not the preset', async () => {
    st.preset.error = { response: { status: 403 } };
    renderPage();
    expect(await failureAlert('Access denied')).toHaveTextContent('Your account is not granted this view.');
    expect(screen.queryByRole('region', { name: 'Country preset' })).toBeNull();
  });

  it('a denied claims read shows access denied and no preset values', async () => {
    st.get.mockRejectedValue({ response: { status: 403 } });
    renderPage();
    expect(await failureAlert('Access denied')).toHaveTextContent('Your account is not granted this view.');
    expect(screen.queryByRole('region', { name: 'Country preset' })).toBeNull();
  });

  it('offline: only the offline notice, no claims request', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderPage();
    expect(screen.getByRole('note')).toHaveTextContent('You are offline');
    expect(st.get).not.toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: 'Country preset' })).toBeNull();
  });
});
