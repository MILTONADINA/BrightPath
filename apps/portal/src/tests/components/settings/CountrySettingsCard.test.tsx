import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { DetailedCountryPreset } from '@/hooks/useCountryPreset';

const cp = vi.hoisted(() => ({
  preset: null as DetailedCountryPreset | null,
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
  args: [] as unknown[][],
}));

vi.mock('@/hooks/useCountryPreset', () => ({
  useCountryPreset: (...args: unknown[]) => {
    cp.args.push(args);
    return { preset: cp.preset, isLoading: cp.isLoading, error: cp.error, refetch: cp.refetch };
  },
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { CountrySettingsCard } from '@/components/settings/CountrySettingsCard';

const kenya: DetailedCountryPreset = {
  id: 'ke', country_code: 'KE', name: 'Kenya (CBC)', country_name: 'Kenya', currency: 'KES',
  timezone: 'Africa/Nairobi', grading_system: 'CBC', formats: { date: 'DD/MM/YYYY' },
};

beforeEach(() => {
  cp.preset = kenya;
  cp.isLoading = false;
  cp.error = null;
  cp.refetch.mockReset();
  cp.args = [];
});

describe('CountrySettingsCard', () => {
  it('reads the preset for the given tenant and shows its currency, date format, time zone and grading', () => {
    render(<CountrySettingsCard tenantId="tenant-42" />);
    expect(cp.args[0]).toEqual(['tenant-42']);
    expect(screen.getByText('Your school is configured for Kenya (CBC)')).toBeInTheDocument();
    expect(screen.getByText('KES')).toBeInTheDocument();
    expect(screen.getByText('DD/MM/YYYY')).toBeInTheDocument();
    expect(screen.getByText('Africa/Nairobi')).toBeInTheDocument();
    expect(screen.getByText('CBC')).toBeInTheDocument();
  });

  it('says Not specified when the preset has no grading system', () => {
    cp.preset = { ...kenya, grading_system: undefined };
    render(<CountrySettingsCard tenantId="tenant-42" />);
    expect(screen.getByText('Not specified')).toBeInTheDocument();
  });

  it('renders nothing while loading', () => {
    cp.isLoading = true;
    const { container } = render(<CountrySettingsCard tenantId="tenant-42" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows a retryable unavailable state instead of settings when the read fails', () => {
    cp.error = new Error('preset read failed');
    render(<CountrySettingsCard tenantId="tenant-42" />);
    expect(screen.getByText('Country settings unavailable')).toBeInTheDocument();
    expect(screen.queryByText('KES')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /retry|try again/i }));
    expect(cp.refetch).toHaveBeenCalledTimes(1);
  });
});
