import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: vi.fn() }));

// Mock constants that OrgInfoForm imports
vi.mock('@/lib/constants/timezones', () => ({
  TIMEZONES: [
    { value: 'Africa/Nairobi', label: '(UTC+3:00) Nairobi' },
    { value: 'Africa/Lagos', label: '(UTC+1:00) Lagos' },
  ],
}));

vi.mock('@/lib/constants/locales', () => ({
  LOCALES: [
    { value: 'en', label: 'English' },
    { value: 'fr', label: 'French' },
    { value: 'sw', label: 'Swahili' },
  ],
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label data-testid="label" htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value, disabled }: any) => (
    <div data-testid="select" data-value={value} data-disabled={disabled}>
      <button onClick={() => onValueChange?.('test-value')}>{children}</button>
    </div>
  ),
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid="select-item" data-value={value}>{children}</div>,
  SelectTrigger: ({ children, id }: any) => <div data-testid="select-trigger" id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span data-testid="select-value">{placeholder}</span>,
}));

import { OrgInfoForm } from '@/components/onboarding/steps/org-basics/OrgInfoForm';
import type { OrgBasicsForm, CountryPreset } from '@/components/onboarding/steps/org-basics/orgBasicsSchema';

const minimalSchema = z.object({
  orgName: z.string().min(2).default(''),
  slug: z.string().min(3).default(''),
  countryPresetId: z.string().min(1).default(''),
  currency: z.string().min(1).default(''),
  timezone: z.string().min(1).default(''),
  locale: z.string().min(1).default(''),
});

const mockCountryPresets: CountryPreset[] = [
  { id: 'ke', name: 'Kenya' },
  { id: 'ng', name: 'Nigeria' },
  { id: 'za', name: 'South Africa' },
];

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function TestWrapper({
  countryPresets = mockCountryPresets,
  selectedCountry = '',
  isLoading = false,
}: {
  countryPresets?: CountryPreset[];
  selectedCountry?: string;
  isLoading?: boolean;
}) {
  const { register, setValue, watch, formState: { errors } } = useForm<OrgBasicsForm>({
    resolver: zodResolver(minimalSchema as any),
    defaultValues: {
      orgName: '',
      slug: '',
      countryPresetId: '',
      currency: '',
      timezone: '',
      locale: '',
    },
  });

  return (
    <OrgInfoForm
      register={register}
      setValue={setValue}
      watch={watch}
      errors={errors}
      countryPresets={countryPresets}
      selectedCountry={selectedCountry}
      isLoading={isLoading}
    />
  );
}

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('OrgInfoForm', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(<TestWrapper />);
    expect(container).toBeTruthy();
  });

  it('renders Organization Name label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const orgNameLabel = labels.find(l => l.getAttribute('for') === 'orgName');
    expect(orgNameLabel).toBeTruthy();
  });

  it('renders School URL (Slug) label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const slugLabel = labels.find(l => l.getAttribute('for') === 'slug');
    expect(slugLabel).toBeTruthy();
  });

  it('renders Country label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const countryLabel = labels.find(l => l.getAttribute('for') === 'countryPresetId');
    expect(countryLabel).toBeTruthy();
  });

  it('renders Currency label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const currencyLabel = labels.find(l => l.getAttribute('for') === 'currency');
    expect(currencyLabel).toBeTruthy();
  });

  it('renders Timezone label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const timezoneLabel = labels.find(l => l.getAttribute('for') === 'timezone');
    expect(timezoneLabel).toBeTruthy();
  });

  it('renders Language / Locale label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const localeLabel = labels.find(l => l.getAttribute('for') === 'locale');
    expect(localeLabel).toBeTruthy();
  });

  it('renders org name and slug inputs', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    expect(inputs.length).toBeGreaterThanOrEqual(2);
  });

  it('renders country select dropdown', () => {
    wrap(<TestWrapper />);
    const selects = screen.getAllByTestId('select');
    expect(selects.length).toBeGreaterThan(0);
  });

  it('renders brightpath.africa slug prefix', () => {
    wrap(<TestWrapper />);
    expect(screen.getByText('brightpath.africa/')).toBeTruthy();
  });

  it('renders loading state when isLoading is true', () => {
    wrap(<TestWrapper isLoading={true} />);
    const selects = screen.getAllByTestId('select');
    // Country select should be disabled when loading
    const countrySelect = selects.find(s => s.getAttribute('data-disabled') === 'true');
    expect(countrySelect).toBeTruthy();
  });

  it('renders currency items in select', () => {
    wrap(<TestWrapper />);
    const selectItems = screen.getAllByTestId('select-item');
    // Currency options like KES, UGX etc
    const kesItem = selectItems.find(i => i.getAttribute('data-value') === 'KES');
    expect(kesItem).toBeTruthy();
  });

  it('renders unique slug hint text', () => {
    wrap(<TestWrapper />);
    expect(screen.getByText(/unique address on BrightPath/)).toBeTruthy();
  });

  it('renders country presets in select', () => {
    wrap(<TestWrapper countryPresets={mockCountryPresets} />);
    const selectItems = screen.getAllByTestId('select-item');
    const kenyaItem = selectItems.find(i => i.textContent?.includes('Kenya'));
    expect(kenyaItem).toBeTruthy();
  });
});
