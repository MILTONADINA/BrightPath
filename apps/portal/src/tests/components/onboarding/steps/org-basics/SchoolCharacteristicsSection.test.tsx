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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select" data-value={value ?? ''}>
      <button onClick={() => onValueChange?.('test-value')}>{children}</button>
    </div>
  ),
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid="select-item" data-value={value}>{children}</div>,
  SelectTrigger: ({ children, id }: any) => <div data-testid="select-trigger" id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span data-testid="select-value">{placeholder}</span>,
}));

import { SchoolCharacteristicsSection } from '@/components/onboarding/steps/org-basics/SchoolCharacteristicsSection';
import type { OrgBasicsForm } from '@/components/onboarding/steps/org-basics/orgBasicsSchema';

const minimalSchema = z.object({
  orgName: z.string().default(''),
  slug: z.string().default(''),
  countryPresetId: z.string().default(''),
  currency: z.string().default(''),
  timezone: z.string().default(''),
  locale: z.string().default(''),
  curriculum: z.string().optional(),
  boardingType: z.enum(['day', 'boarding', 'mixed']).optional(),
  gender: z.enum(['co-ed', 'boys', 'girls']).optional(),
  capacity: z.number().optional(),
});

const createQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function TestWrapper() {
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
    <SchoolCharacteristicsSection
      register={register}
      setValue={setValue}
      watch={watch}
      errors={errors}
    />
  );
}

const wrap = (ui: React.ReactElement, qc = createQC()) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('SchoolCharacteristicsSection', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders without crashing', () => {
    const { container } = wrap(<TestWrapper />);
    expect(container).toBeTruthy();
  });

  it('renders School Characteristics heading', () => {
    wrap(<TestWrapper />);
    expect(screen.getByText('School Characteristics')).toBeTruthy();
  });

  it('renders Curriculum label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const curriculumLabel = labels.find(l => l.getAttribute('for') === 'curriculum');
    expect(curriculumLabel).toBeTruthy();
  });

  it('renders Boarding Type label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const boardingLabel = labels.find(l => l.getAttribute('for') === 'boardingType');
    expect(boardingLabel).toBeTruthy();
  });

  it('renders Gender label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const genderLabel = labels.find(l => l.getAttribute('for') === 'gender');
    expect(genderLabel).toBeTruthy();
  });

  it('renders Student Capacity label', () => {
    wrap(<TestWrapper />);
    const labels = screen.getAllByTestId('label');
    const capacityLabel = labels.find(l => l.getAttribute('for') === 'capacity');
    expect(capacityLabel).toBeTruthy();
  });

  it('renders capacity input as number type', () => {
    wrap(<TestWrapper />);
    const inputs = screen.getAllByTestId('input');
    const capacityInput = inputs.find(i => i.getAttribute('id') === 'capacity');
    expect(capacityInput?.getAttribute('type')).toBe('number');
  });

  it('renders select dropdowns for curriculum, boarding type, gender', () => {
    wrap(<TestWrapper />);
    const selects = screen.getAllByTestId('select');
    expect(selects.length).toBe(3);
  });

  it('renders curriculum select with KCSE option', () => {
    wrap(<TestWrapper />);
    const selectItems = screen.getAllByTestId('select-item');
    const kcseItem = selectItems.find(i => i.getAttribute('data-value') === 'kcse');
    expect(kcseItem).toBeTruthy();
  });

  it('renders curriculum select with IB option', () => {
    wrap(<TestWrapper />);
    const selectItems = screen.getAllByTestId('select-item');
    const ibItem = selectItems.find(i => i.getAttribute('data-value') === 'ib');
    expect(ibItem).toBeTruthy();
  });

  it('renders boarding type select with day school option', () => {
    wrap(<TestWrapper />);
    const selectItems = screen.getAllByTestId('select-item');
    const dayItem = selectItems.find(i => i.getAttribute('data-value') === 'day');
    expect(dayItem).toBeTruthy();
  });

  it('renders gender select with co-ed option', () => {
    wrap(<TestWrapper />);
    const selectItems = screen.getAllByTestId('select-item');
    const coEdItem = selectItems.find(i => i.getAttribute('data-value') === 'co-ed');
    expect(coEdItem).toBeTruthy();
  });

  it('renders capacity hint text', () => {
    wrap(<TestWrapper />);
    expect(screen.getByText(/Maximum number of students/)).toBeTruthy();
  });
});
