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

import { ContactSection } from '@/components/onboarding/steps/org-basics/ContactSection';
import type { OrgBasicsForm } from '@/components/onboarding/steps/org-basics/orgBasicsSchema';

const minimalSchema = z.object({
  orgName: z.string().default(''),
  slug: z.string().default(''),
  countryPresetId: z.string().default(''),
  currency: z.string().default(''),
  timezone: z.string().default(''),
  locale: z.string().default(''),
  address: z.string().optional(),
  city: z.string().optional(),
  postalCode: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  website: z.string().optional(),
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
    },
  });

  return <ContactSection register={register} errors={errors} />;
}

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('ContactSection', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(<TestWrapper />);
    expect(container).toBeTruthy();
  });

  it('renders Contact Information heading', () => {
    wrap(<TestWrapper />);
    expect(screen.getByText('Contact Information')).toBeTruthy();
  });

  it('renders Physical Address label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const addressLabel = labels.find(l => l.getAttribute('for') === 'address');
    expect(addressLabel).toBeTruthy();
  });

  it('renders City / Town label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const cityLabel = labels.find(l => l.getAttribute('for') === 'city');
    expect(cityLabel).toBeTruthy();
  });

  it('renders Postal Code label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const postalLabel = labels.find(l => l.getAttribute('for') === 'postalCode');
    expect(postalLabel).toBeTruthy();
  });

  it('renders Phone Number label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const phoneLabel = labels.find(l => l.getAttribute('for') === 'phone');
    expect(phoneLabel).toBeTruthy();
  });

  it('renders School Email label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const emailLabel = labels.find(l => l.getAttribute('for') === 'email');
    expect(emailLabel).toBeTruthy();
  });

  it('renders Website label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const websiteLabel = labels.find(l => l.getAttribute('for') === 'website');
    expect(websiteLabel).toBeTruthy();
  });

  it('renders multiple inputs for contact fields', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    expect(inputs.length).toBeGreaterThanOrEqual(4);
  });

  it('renders phone input with tel type', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    const phoneInput = inputs.find(i => i.getAttribute('id') === 'phone');
    expect(phoneInput?.getAttribute('type')).toBe('tel');
  });

  it('renders email input with email type', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    const emailInput = inputs.find(i => i.getAttribute('id') === 'email');
    expect(emailInput?.getAttribute('type')).toBe('email');
  });

  it('renders website input with url type', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    const websiteInput = inputs.find(i => i.getAttribute('id') === 'website');
    expect(websiteInput?.getAttribute('type')).toBe('url');
  });

  it('renders phone hint text', () => {
    wrap(<TestWrapper />);
    expect(screen.getByText(/Include country code/)).toBeTruthy();
  });
});
