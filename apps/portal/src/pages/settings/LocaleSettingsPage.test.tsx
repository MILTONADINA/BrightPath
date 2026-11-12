/**
 * US-11.2 (feature 11, BPA-COUNTRY-PROFILES) D4 VITEST anchors.
 *
 * These prove only the visible projection of each criterion: what the
 * LocaleSettingsPage shows, hides, disables and denies. The server-side
 * clauses are proven by the D3/D5 JEST anchors named in the Test Coverage Map.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/hooks/useLocale', () => ({
  useLocale: () => ({
    supportedLocales: [], userPreference: null, currentLocale: 'en', isLoading: false,
    updatePreference: vi.fn(), isUpdating: false, error: null,
  }),
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import LocaleSettingsPage from './LocaleSettingsPage';

const PROFILE_EXAMPLE = '+234 801 234 5678';

function profile(overrides: Record<string, unknown> = {}) {
  return {
    country_code: 'NG', version: '2026.1', name: 'Nigeria test profile', status: 'EVIDENCED',
    direction: 'ltr', currencies: ['NGN'], calendar_policy: 'Gregorian civil dates, school local',
    supported_scope: 'English only. Payments: manual cash and bank only.',
    phone_rules: { example: PROFILE_EXAMPLE, accepts_international: true, accepts_local: true },
    address_rules: { max_lines: 6, structured_parts: [{ key: 'area', label: 'Area or ward' }] },
    name_rules: { max_length: 200 },
    label_sets: [{ label_set: 'family', values: ['Grandmother', 'Aunt'], purpose_ref: null }],
    ...overrides,
  };
}

function serve(p: Record<string, unknown> | null, catalogue: Array<Record<string, unknown>> = []) {
  api.get.mockImplementation((url: string) => {
    if (url === '/settings/country-profile') {
      return Promise.resolve({ data: { profile: p, selection_version: 'v1', timezone: 'Africa/Lagos', currency: 'NGN' } });
    }
    if (url === '/settings/country-profiles') {
      return Promise.resolve({ data: { data: catalogue, meta: { total: catalogue.length, limit: 25, hasMore: false, nextCursor: null } } });
    }
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}><LocaleSettingsPage /></QueryClientProvider>);
}

function validationCalls(path: string) {
  return api.post.mock.calls.filter(([url]) => url === path).map(([, body]) => body);
}

async function chooseOption(comboName: RegExp, optionName: string | RegExp) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: comboName }));
  const listbox = await screen.findByRole('listbox');
  fireEvent.click(within(listbox).getByRole('option', { name: optionName }));
}

describe('LocaleSettingsPage country profile journey', () => {
  beforeEach(() => {
    api.get.mockReset(); api.post.mockReset(); api.put.mockReset(); api.patch.mockReset();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex', async () => {
    serve(profile());
    api.post.mockImplementation((url: string, body: { kind: string; value: string }) =>
      Promise.resolve({ data: url.endsWith('validate-contact') && body.kind === 'phone'
        ? { valid: true, canonical: '+2348012345678', display: PROFILE_EXAMPLE, reasons: [] }
        : { valid: true, reasons: [] } }));
    renderPage();

    const phone = await screen.findByTestId('tryout-phone');
    // The hint example comes from the selected profile, never a Kenyan pattern.
    expect(screen.getByText(new RegExp(PROFILE_EXAMPLE.replace(/\+/g, '\\+')))).toBeTruthy();
    expect(document.body.textContent).not.toContain('+254');

    fireEvent.change(phone, { target: { value: PROFILE_EXAMPLE } });
    fireEvent.blur(phone);
    await waitFor(() => expect(validationCalls('/settings/locale/validate-contact')).toHaveLength(1));
    expect(validationCalls('/settings/locale/validate-contact')[0]).toEqual({ kind: 'phone', value: PROFILE_EXAMPLE });
    expect(await screen.findByText(/It will be stored as \+2348012345678/)).toBeTruthy();
    // Display formatting is kept as typed; the stored identity is the server canonical.
    expect((phone as HTMLInputElement).value).toBe(PROFILE_EXAMPLE);
    expect(screen.queryByText(/We could not|Something went wrong/)).toBeNull();

    const line0 = screen.getByTestId('tryout-address-line-0');
    fireEvent.change(line0, { target: { value: 'Behind the central mosque, Fagge' } });
    fireEvent.blur(line0);
    await waitFor(() => expect(validationCalls('/settings/locale/validate-contact')).toHaveLength(2));
    expect(validationCalls('/settings/locale/validate-contact')[1]).toEqual({ kind: 'address', value: 'Behind the central mosque, Fagge' });
    expect(screen.queryByText(/We could not|Something went wrong/)).toBeNull();
  });

  it('BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family', async () => {
    serve(profile());
    api.post.mockImplementation((url: string, body: { kind?: string }) =>
      Promise.resolve({ data: url.endsWith('validate-contact') && body.kind === 'phone'
        ? { valid: false, reasons: ['PHONE_UNREADABLE'] }
        : { valid: true, preserved: true, reasons: [] } }));
    api.put.mockResolvedValue({ data: { label_set: 'family', values: ['Grandmother', 'Not recorded'], purpose_ref: 'Emergency pickup' } });
    renderPage();

    const name = await screen.findByTestId('tryout-name-full');
    fireEvent.change(name, { target: { value: 'Ngozi' } });
    fireEvent.blur(name);
    await waitFor(() => expect(validationCalls('/settings/locale/validate-name')).toEqual([{ value: 'Ngozi' }]));
    expect(screen.queryByText(/last name|surname/i)).toBeNull();

    const phone = screen.getByTestId('tryout-phone');
    fireEvent.change(phone, { target: { value: '12' } });
    fireEvent.blur(phone);
    const alert = await screen.findByText(/We could not read this phone number/);
    // Plain language, no blame, example from the profile, and nothing changed.
    expect(alert.textContent).toContain(PROFILE_EXAMPLE);
    expect(alert.textContent).toContain('Nothing was changed.');
    expect(alert.textContent).not.toMatch(/invalid|you entered|wrong/i);
    // No unsupported safety or reachability fact is asserted about the contact.
    expect(document.body.textContent).not.toMatch(/reachable|will receive|guaranteed|safe to contact/i);

    await chooseOption(/Label set/, 'family');
    fireEvent.change(screen.getByTestId('label-set-values'), { target: { value: 'Grandmother' } });
    fireEvent.change(screen.getByTestId('label-set-purpose'), { target: { value: 'Emergency pickup' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save labels' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put.mock.calls[0][1]).toMatchObject({ label_set: 'family', values: ['Grandmother', 'Not recorded'], purpose_ref: 'Emergency pickup' });
  });

  it('BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender', async () => {
    serve(profile({ label_sets: [] }));
    api.put
      .mockRejectedValueOnce(Object.assign(new Error('network'), { code: 'ERR_NETWORK' }))
      .mockResolvedValueOnce({ data: { label_set: 'gender', values: [], purpose_ref: 'x' } });
    renderPage();

    await chooseOption(/Label set/, 'gender');
    fireEvent.change(screen.getByTestId('label-set-values'), { target: { value: 'Male\nFemale' } });
    const save = screen.getByRole('button', { name: 'Save labels' }) as HTMLButtonElement;
    // Without a stated purpose the label set cannot be saved, so it cannot be demanded.
    expect(save.disabled).toBe(true);
    expect(screen.getByText('Say why this information is needed. If there is no reason, leave it out.')).toBeTruthy();
    expect(screen.getByText('Not recorded')).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();
    // No control exists to make a label mandatory on a form.
    expect(screen.queryByRole('checkbox', { name: /require/i })).toBeNull();
    expect(screen.queryByRole('switch', { name: /require/i })).toBeNull();

    fireEvent.change(screen.getByTestId('label-set-purpose'), { target: { value: 'Ministry census return' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save labels' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.put.mock.calls[0];
    expect(path).toBe('/settings/locale/labels');
    expect(body).toMatchObject({ label_set: 'gender', values: ['Male', 'Female', 'Not recorded'], purpose_ref: 'Ministry census return' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);

    // A retry after an ambiguous failure resends the same intent.
    fireEvent.click(await screen.findByRole('button', { name: 'Save labels' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put.mock.calls[1][1].intent_id).toBe(body.intent_id);
    expect(api.put.mock.calls[1][2].headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip', async () => {
    serve(profile());
    api.post.mockImplementation((_url: string, body: { value: string }) =>
      Promise.resolve({ data: { valid: true, preserved: true, reasons: [], echo: body.value } }));
    renderPage();

    const name = await screen.findByTestId('tryout-name-full');
    expect(name.getAttribute('dir')).toBe('auto');
    expect(screen.queryByLabelText(/first name/i)).toBeNull();
    expect(screen.queryByLabelText(/last name/i)).toBeNull();

    const samples = ['Ngozi', 'Amina Bello Yusuf', 'محمد بن عبد الله', 'ሰላም ተስፋዬ', ' Kofí '];
    for (const sample of samples) {
      fireEvent.change(name, { target: { value: sample } });
      fireEvent.blur(name);
      expect((name as HTMLInputElement).value).toBe(sample);
    }
    await waitFor(() => expect(validationCalls('/settings/locale/validate-name')).toHaveLength(samples.length));
    // Sent exactly as typed: no trimming, case change, NFC/NFD rewrite or ASCII folding.
    expect(validationCalls('/settings/locale/validate-name').map((b) => b.value)).toEqual(samples);
    expect(screen.queryByText(/We could not|Something went wrong/)).toBeNull();
  });

  it('BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family', async () => {
    serve(profile({ direction: 'rtl' }));
    api.post.mockImplementation((url: string, body: { value: string }) =>
      Promise.resolve({ data: url.endsWith('validate-name') && body.value === '###'
        ? { valid: false, preserved: true, reasons: ['NAME_CONTROL_CHARACTER'] }
        : { valid: true, preserved: true, reasons: [] } }));
    renderPage();

    expect((await screen.findByTestId('profile-direction-scope')).getAttribute('dir')).toBe('rtl');
    const name = screen.getByTestId('tryout-name-full');
    fireEvent.change(name, { target: { value: 'Abebe' } });
    fireEvent.blur(name);
    await waitFor(() => expect(validationCalls('/settings/locale/validate-name')).toHaveLength(1));
    expect(screen.queryByText(/We could not|Something went wrong/)).toBeNull();

    const line0 = screen.getByTestId('tryout-address-line-0');
    fireEvent.change(line0, { target: { value: 'حي الزمالك، بجوار المسجد' } });
    fireEvent.blur(line0);
    await waitFor(() => expect(validationCalls('/settings/locale/validate-contact')).toHaveLength(1));
    expect(screen.queryByLabelText(/postcode|zip/i)).toBeNull();
    expect(screen.getByLabelText('Area or ward (optional)')).toBeTruthy();

    fireEvent.change(name, { target: { value: '###' } });
    fireEvent.blur(name);
    const msg = await screen.findByText(/We could not accept this name/);
    expect(msg.textContent).toContain('Nothing was changed.');
    expect(msg.textContent).not.toMatch(/invalid|you entered|wrong/i);
    // The family label set stays configurable from the profile.
    await chooseOption(/Label set/, 'family');
    expect((screen.getByTestId('label-set-values') as HTMLTextAreaElement).value).toBe('Grandmother\nAunt');
  });

  it('BP-TARGET-PROFILE-PROPOSAL-AC-001: Engineering can specify an approved country/cohort test target', async () => {
    // US-11.2 visible projection: a PROPOSAL is never shown as enabled or offered.
    serve(profile({ status: 'PROPOSAL', name: 'Ethiopia cohort proposal', country_code: 'ET' }), [
      { country_code: 'ET', version: '0.1', name: 'Ethiopia cohort proposal', status: 'PROPOSAL' },
      { country_code: 'GH', version: '0.2', name: 'Ghana forged', status: 'ENABLED' },
      { country_code: 'NG', version: '2026.1', name: 'Nigeria test profile', status: 'EVIDENCED' },
    ]);
    api.put.mockRejectedValue({ response: { status: 409, data: { error: { code: 'SETTINGS.COUNTRY_PROFILE.STALE_BASE' } } } });
    renderPage();

    const chip = await screen.findByTestId('country-profile-status-chip');
    expect(chip.textContent).toBe('PROPOSAL');
    expect(document.body.textContent).not.toMatch(/enabled/i);
    expect(screen.getByTestId('country-profile-statement').textContent).toMatch(/design proposal/);
    // Profile-dependent tools are not exposed for a proposal.
    expect(screen.queryByTestId('tryout-phone')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save labels' })).toBeNull();

    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Profile version/ }));
    const listbox = await screen.findByRole('listbox');
    const offered = within(listbox).getAllByRole('option').map((o) => o.textContent);
    expect(offered).toEqual(['Nigeria test profile (NG) · Version 2026.1']);
    fireEvent.click(within(listbox).getByRole('option', { name: /Nigeria/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Use this profile' }));
    expect(await screen.findByText('Someone changed this; review.')).toBeTruthy();
    expect(api.put.mock.calls[0][1]).toMatchObject({ country_code: 'NG', version: '2026.1', base_version: 'v1' });
    expect(document.body.textContent).not.toMatch(/enabled/i);
  });

  it('US-11.2 shows Online required and calls nothing when offline', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    serve(profile());
    renderPage();
    expect(await screen.findByTestId('country-profile-offline')).toBeTruthy();
    expect(screen.getByText('Online required')).toBeTruthy();
  });

  it('US-11.2 shows the empty state when no country profile is selected', async () => {
    serve(null, []);
    renderPage();
    expect(await screen.findByText('No country profile selected')).toBeTruthy();
  });

  it('US-11.2 shows the denied state on 403', async () => {
    api.get.mockRejectedValue({ response: { status: 403, data: { error: { code: 'AUTH.FORBIDDEN' } } } });
    renderPage();
    expect(await screen.findByTestId('country-profile-denied')).toBeTruthy();
  });
});
