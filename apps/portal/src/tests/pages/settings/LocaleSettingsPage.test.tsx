import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ProfileClaimsView } from '@/hooks/cohort-profiles/cohort-profiles-api';

type GetResult = { data: ProfileClaimsView };
type LocaleOption = { locale_code: string; locale_name: string; is_default?: boolean };
type PrefUpdate = { locale_code?: string; date_format?: string };
type FormatPrefsProps = { values: { date_format?: string } | null | undefined; disabled: boolean; onChange: (u: PrefUpdate) => void };
type Selection = { isSuccess: boolean; data?: { timezone: string; currency: string; profile: { status: string; label_sets: string[] } | null } };

const st = vi.hoisted(() => ({
  get: vi.fn<(url: string) => Promise<GetResult>>(),
  locale: {
    supportedLocales: [] as LocaleOption[],
    userPreference: null as { date_format?: string } | null,
    currentLocale: undefined as string | undefined,
    isLoading: false,
    error: null as unknown,
    retry: vi.fn(),
    updatePreference: vi.fn<(u: PrefUpdate) => void>(),
    isUpdating: false,
  },
  selection: { isSuccess: false } as Selection,
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (url: string) => st.get(url) },
}));
vi.mock('@/hooks/useLocale', () => ({ useLocale: () => st.locale }));
vi.mock('@/features/country-profiles/hooks', () => ({ useTenantCountryProfile: () => st.selection }));
// Feature-11 panels are separately tested; stubs prove which ones this page shows.
vi.mock('@/features/country-profiles/CountryProfileCard', () => ({ CountryProfileCard: () => <p>panel: country profile</p> }));
vi.mock('@/features/country-profiles/ContactTryOutPanel', () => ({ ContactTryOutPanel: () => <p>panel: contact try-out</p> }));
vi.mock('@/features/country-profiles/LabelSetEditor', () => ({ LabelSetEditor: () => <p>panel: label sets</p> }));
vi.mock('@/features/country-profiles/LocaleFormatsPanel', () => ({ LocaleFormatsPanel: () => <p>panel: school formats</p> }));
vi.mock('@/features/country-profiles/UserDisplayPreferences', () => ({ UserDisplayPreferences: () => <p>panel: display preferences</p> }));
vi.mock('@/components/cohort-profiles/LocaleFormatPreferences', () => ({
  LocaleFormatPreferences: ({ values, disabled, onChange }: FormatPrefsProps) => (
    <div>
      <span>date format: {values?.date_format ?? 'default'}</span>
      <button disabled={disabled} onClick={() => onChange({ date_format: 'DD/MM/YYYY' })}>Use DD/MM/YYYY</button>
    </div>
  ),
}));

import LocaleSettingsPage from '@/pages/settings/LocaleSettingsPage';

const claims: ProfileClaimsView = {
  profile: { profile_key: 'ke-pilot', version: 5 },
  cells: [
    { dimension: 'locale', subject: 'en', label: 'English', status: 'EVIDENCED' },
    { dimension: 'language', subject: 'fr', label: 'French', status: 'EVIDENCED' },
    { dimension: 'locale', subject: 'sw', label: 'Swahili', status: 'UNAVAILABLE' },
  ],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><LocaleSettingsPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

async function failureAlert(title: string): Promise<HTMLElement> {
  const alert = (await screen.findByText(title)).closest('[role="alert"]');
  if (!(alert instanceof HTMLElement)) throw new Error(`no alert titled ${title}`);
  return alert;
}

beforeEach(() => {
  st.get.mockReset();
  st.get.mockResolvedValue({ data: claims });
  st.locale.supportedLocales = [{ locale_code: 'en', locale_name: 'English', is_default: true }, { locale_code: 'am', locale_name: 'Amharic' }];
  st.locale.userPreference = { date_format: 'YYYY-MM-DD' };
  st.locale.currentLocale = 'en';
  st.locale.isLoading = false;
  st.locale.error = null;
  st.locale.retry.mockReset();
  st.locale.updatePreference.mockReset();
  st.locale.isUpdating = false;
  st.selection = { isSuccess: false };
});
afterEach(() => vi.restoreAllMocks());

describe('LocaleSettingsPage', () => {
  it('lists profile and tenant languages with their status, tenant-only languages as not yet available', async () => {
    renderPage();
    const table = await screen.findByRole('table', { name: /Languages \(2 of 4 evidenced\)/ });
    expect(st.get).toHaveBeenCalledWith('/profile/claims');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual(['Amharic', 'English', 'French', 'Swahili']);
    expect(rows[0]).toHaveTextContent('Not yet available');
    expect(rows[1]).toHaveTextContent('Evidenced');
    expect(rows[3]).toHaveTextContent('Not yet available');
    expect(within(screen.getByRole('region', { name: 'Language choice' })).getByText('en')).toBeInTheDocument();
  });

  it('offers only evidenced languages as choices and saves the chosen locale code', async () => {
    renderPage();
    await screen.findByRole('table');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Language' }));
    const listbox = screen.getByRole('listbox');
    expect(within(listbox).getAllByRole('option').map((o) => o.textContent)).toEqual(['English', 'French']);
    fireEvent.click(within(listbox).getByRole('option', { name: 'French' }));
    expect(st.locale.updatePreference).toHaveBeenCalledWith({ locale_code: 'fr' });
  });

  it('offers no language choice when the only evidenced language is already in use', async () => {
    st.get.mockResolvedValue({ data: { ...claims, cells: [claims.cells[0], claims.cells[2]] } });
    renderPage();
    await screen.findByRole('table');
    expect(screen.queryByRole('combobox', { name: 'Language' })).toBeNull();
  });

  it('disables the language choice while an update is in flight', async () => {
    st.locale.isUpdating = true;
    renderPage();
    await screen.findByRole('table');
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Use DD/MM/YYYY' })).toBeDisabled();
  });

  it('passes saved format preferences down and forwards a format change unchanged', async () => {
    renderPage();
    expect(await screen.findByText('date format: YYYY-MM-DD')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use DD/MM/YYYY' }));
    expect(st.locale.updatePreference).toHaveBeenCalledWith({ date_format: 'DD/MM/YYYY' });
  });

  it('shows "Not set" when there is no current language', async () => {
    st.locale.currentLocale = undefined;
    renderPage();
    await screen.findByRole('table');
    expect(within(screen.getByRole('region', { name: 'Language choice' })).getByText('Not set')).toBeInTheDocument();
  });

  it('shows the locale-settings loading status after evidence is ready', async () => {
    st.locale.isLoading = true;
    renderPage();
    expect(await screen.findByText('Loading your locale settings')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('a failed locale read is a retryable failure that calls retry', async () => {
    st.locale.error = { response: { status: 500 } };
    renderPage();
    const alert = await failureAlert('Could not load');
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(st.locale.retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('a denied claims read shows access denied and no language choice', async () => {
    st.get.mockRejectedValue({ response: { status: 403 } });
    renderPage();
    await failureAlert('Access denied');
    expect(screen.queryByRole('region', { name: 'Language choice' })).toBeNull();
  });

  it('shows profile-dependent panels only for an EVIDENCED country profile', async () => {
    st.selection = { isSuccess: true, data: { timezone: 'Africa/Nairobi', currency: 'KES', profile: { status: 'EVIDENCED', label_sets: [] } } };
    const { unmount } = renderPage();
    await screen.findByRole('table');
    expect(screen.getByText('panel: school formats')).toBeInTheDocument();
    expect(screen.getByText('panel: contact try-out')).toBeInTheDocument();
    expect(screen.getByText('panel: label sets')).toBeInTheDocument();
    unmount();
    st.selection = { isSuccess: true, data: { timezone: 'Africa/Nairobi', currency: 'KES', profile: { status: 'PROPOSAL', label_sets: [] } } };
    renderPage();
    await screen.findByRole('table');
    expect(screen.getByText('panel: school formats')).toBeInTheDocument();
    expect(screen.queryByText('panel: contact try-out')).toBeNull();
    expect(screen.queryByText('panel: label sets')).toBeNull();
  });

  it('offline: shows the offline notice, no claims request and no display preferences', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderPage();
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    expect(st.get).not.toHaveBeenCalled();
    expect(screen.queryByText('panel: display preferences')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('online: shows the display-preferences panel and the English-only note', async () => {
    renderPage();
    await screen.findByRole('table');
    expect(screen.getByText('panel: display preferences')).toBeInTheDocument();
    expect(screen.getByText(/The draft profile is English-only/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Country and locale' })).toBeInTheDocument();
  });
});
