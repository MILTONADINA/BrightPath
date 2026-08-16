/**
 * CountrySelectionStep tests
 *
 * Regression for R8-01: the source component previously did
 *   `const [setLoadError] = useState<string | null>(null);`
 * which destructured only the state VALUE (not the setter), so the on-mount
 * call to `setLoadError(null)` inside loadCountries threw
 * "setLoadError is not a function" and crashed the first onboarding step.
 *
 * These tests render the REAL component so a regression of that mis-destructure
 * (or of the loadError wiring) would crash the mount and fail here.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

// The toast ref must be STABLE across renders: the real component memoises
// loadCountries with `useCallback(..., [toast, setLoadError])`, so a fresh
// `vi.fn()` per call would change loadCountries every render and re-fire the
// load effect forever — the component would never settle and no country card
// would render. vi.hoisted gives one shared fn the hoisted vi.mock can close over.
const { toastFn } = vi.hoisted(() => ({ toastFn: vi.fn() }));
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: toastFn }),
}));

vi.mock('@/lib/api/settings', () => ({
  fetchCountries: vi.fn(),
}));

import { CountrySelectionStep } from '@/components/onboarding/CountrySelectionStep';
import { fetchCountries } from '@/lib/api/settings';

const COUNTRIES = [
  {
    id: 'KE',
    name: 'Kenya',
    currency: { code: 'KES', symbol: 'KSh', name: 'Kenya Shilling' },
    education: {}, formats: {}, messaging: {}, created_at: '', updated_at: '',
  },
  {
    id: 'NG',
    name: 'Nigeria',
    currency: { code: 'NGN', symbol: '₦', name: 'Nigerian Naira' },
    education: {}, formats: {}, messaging: {}, created_at: '', updated_at: '',
  },
];

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CountrySelectionStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (fetchCountries as ReturnType<typeof vi.fn>).mockResolvedValue(COUNTRIES);
  });

  it('mounts and loads countries without crashing (R8-01)', async () => {
    wrap(<CountrySelectionStep onNext={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Select Your Country')).toBeTruthy();
    });
    expect(screen.getByText('Kenya')).toBeTruthy();
    expect(screen.getByText('Nigeria')).toBeTruthy();
  });

  it('keeps all 54 backend countries when currency is an ISO code string', async () => {
    const wireCountries = Array.from({ length: 54 }, (_, index) => ({
      id: `C${String(index + 1).padStart(2, '0')}`,
      name: `Country ${index + 1}`,
      currency: 'KES',
    }));
    expect(wireCountries).toHaveLength(54);
    (fetchCountries as ReturnType<typeof vi.fn>).mockResolvedValueOnce(wireCountries);

    wrap(<CountrySelectionStep onNext={vi.fn()} />);

    await waitFor(() => expect(screen.getByText('Country 54')).toBeTruthy());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('enables Continue and calls onNext with the selected country id', async () => {
    const onNext = vi.fn();
    wrap(<CountrySelectionStep onNext={onNext} />);
    await waitFor(() => expect(screen.getByText('Kenya')).toBeTruthy());

    fireEvent.click(screen.getByText('Kenya'));
    fireEvent.click(screen.getByText('Continue'));
    expect(onNext).toHaveBeenCalledWith('KE');
  });

  it('filters countries by search term', async () => {
    wrap(<CountrySelectionStep onNext={vi.fn()} />);
    await waitFor(() => expect(screen.getByText('Kenya')).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText('Search for your country...'), {
      target: { value: 'nigeria' },
    });
    expect(screen.queryByText('Kenya')).toBeNull();
    expect(screen.getByText('Nigeria')).toBeTruthy();
  });

  // Covers the loadError wiring: a fetch failure must surface the inline notice
  // (the loadError VALUE is now consumed) and fall back to the default list.
  it('shows the fallback notice when country loading fails', async () => {
    (fetchCountries as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('boom'));
    wrap(<CountrySelectionStep onNext={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expect(screen.getByText(/Showing the bundled country list/)).toBeTruthy();
    expect(screen.getByText(/boom/)).toBeTruthy();
    expect(screen.getByText('Algeria')).toBeTruthy();
    expect(screen.getByText('Zimbabwe')).toBeTruthy();
    expect(screen.getAllByRole('button').length).toBeGreaterThanOrEqual(54);
  });
});
