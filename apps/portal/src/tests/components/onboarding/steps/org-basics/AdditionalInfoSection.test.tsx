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

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label data-testid="label" htmlFor={htmlFor}>{children}</label>,
}));

import { AdditionalInfoSection } from '@/components/onboarding/steps/org-basics/AdditionalInfoSection';
import type { OrgBasicsForm } from '@/components/onboarding/steps/org-basics/orgBasicsSchema';

// Minimal schema matching the fields used by AdditionalInfoSection
const minimalSchema = z.object({
  orgName: z.string().default(''),
  slug: z.string().default(''),
  countryPresetId: z.string().default(''),
  currency: z.string().default(''),
  timezone: z.string().default(''),
  locale: z.string().default(''),
  principalName: z.string().optional(),
  establishedYear: z.number().optional(),
});

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function TestWrapper() {
  const { register, formState: { errors } } = useForm<OrgBasicsForm>({
    resolver: zodResolver(minimalSchema as any),
    defaultValues: {
      orgName: '',
      slug: '',
      countryPresetId: '',
      currency: '',
      timezone: '',
      locale: '',
      principalName: '',
    },
  });

  return <AdditionalInfoSection register={register} errors={errors} />;
}

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('AdditionalInfoSection', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(<TestWrapper />);
    expect(container).toBeTruthy();
  });

  it('renders Additional Information heading', () => {
    wrap(<TestWrapper />);
    expect(screen.getByText('Additional Information')).toBeTruthy();
  });

  it('renders Principal / Head Teacher Name label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const principalLabel = labels.find(l => l.getAttribute('for') === 'principalName');
    expect(principalLabel).toBeTruthy();
  });

  it('renders Year Established label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const yearLabel = labels.find(l => l.getAttribute('for') === 'establishedYear');
    expect(yearLabel).toBeTruthy();
  });

  it('renders two inputs', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    expect(inputs.length).toBe(2);
  });

  it('renders principal name input with placeholder', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    const principalInput = inputs.find(i => i.getAttribute('id') === 'principalName');
    expect(principalInput).toBeTruthy();
    expect(principalInput?.getAttribute('placeholder')).toContain('Dr.');
  });

  it('renders established year input as number type', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    const yearInput = inputs.find(i => i.getAttribute('id') === 'establishedYear');
    expect(yearInput).toBeTruthy();
    expect(yearInput?.getAttribute('type')).toBe('number');
  });

  it('renders with correct min year on established year input', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    const yearInput = inputs.find(i => i.getAttribute('id') === 'establishedYear');
    expect(yearInput?.getAttribute('min')).toBe('1800');
  });
});
