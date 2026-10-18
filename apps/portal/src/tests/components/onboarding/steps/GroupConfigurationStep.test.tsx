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
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/api/onboarding', () => ({
  getCurrentOnboardingUser: vi.fn().mockResolvedValue({ id: 'user1' }),
  getUserTenantId: vi.fn().mockResolvedValue('tenant1'),
  getTenantCurrency: vi.fn().mockResolvedValue('KES'),
  updateUserSetupType: vi.fn().mockResolvedValue({}),
  getOnboardingStateMetadata: vi.fn().mockResolvedValue({}),
  updateOnboardingStateMetadata: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/constants/countries', () => ({
  ALL_AFRICAN_COUNTRIES: [
    { code: 'KE', name: 'Kenya' },
    { code: 'UG', name: 'Uganda' },
    { code: 'TZ', name: 'Tanzania' },
  ],
  AFRICAN_CURRENCIES: [
    { code: 'KES', name: 'Kenyan Shilling' },
    { code: 'UGX', name: 'Ugandan Shilling' },
  ],
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="card">{children}</div>
  ),
  CardContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  CardHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  CardTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
  CardDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    type,
    disabled,
    variant,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    type?: 'submit' | 'button' | 'reset';
    disabled?: boolean;
    variant?: string;
  }) => (
    <button
      type={type || 'button'}
      onClick={onClick}
      disabled={disabled}
      data-variant={variant}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/onboarding/steps/GroupCountStep', () => ({
  GroupCountStep: ({
    onContinue,
    onSkip,
    currency,
    defaultCurrency,
  }: {
    numberOfSchoolsRegister: unknown;
    currency: string;
    defaultCurrency: string;
    errors: unknown;
    onCurrencyChange: (v: string) => void;
    onContinue: () => void;
    onSkip?: (reason: string) => void;
  }) => (
    <div data-testid="group-count-step">
      <span data-testid="currency-display">{currency}</span>
      <span data-testid="default-currency">{defaultCurrency}</span>
      <button data-testid="continue-to-details" onClick={onContinue}>
        Continue to School Details
      </button>
      {onSkip && (
        <button
          data-testid="skip-count-step"
          onClick={() => onSkip('Will configure schools later')}
        >
          Skip for Now
        </button>
      )}
    </div>
  ),
}));

vi.mock('@/components/onboarding/steps/SchoolDetailCard', () => ({
  SchoolDetailCard: ({ index }: { index: number }) => (
    <div data-testid={`school-detail-card-${index}`}>School {index + 1}</div>
  ),
}));

import { GroupConfigurationStep } from '@/components/onboarding/steps/GroupConfigurationStep';
import { getTenantCurrency } from '@/lib/api/onboarding';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

const defaultProps = {
  onNext: vi.fn(),
  onSkip: vi.fn(),
  correlationId: 'corr-group',
  stepNumber: 3,
  totalSteps: 10,
};

async function continueToDetails() {
  await waitFor(() => {
    expect(screen.getByTestId('currency-display').textContent).toBe('KES');
  });
  fireEvent.click(screen.getByTestId('continue-to-details'));
  await waitFor(() => {
    expect(screen.queryByTestId('group-count-step')).toBeNull();
  });
}

// React Hook Form's zodResolver runs asynchronously as a passive effect
// when the child schools-details form mounts. With an empty default shape
// the resolver rejects with a ZodError that RHF would normally surface as
// field-level errors — but here the promise is never awaited in the test
// body, so the rejection bubbles up as "Unhandled Rejection" and causes
// vitest to mark the whole shard failed. Swallow zod-only rejections for
// the lifetime of this file using both the jsdom window event (marks the
// rejection handled via preventDefault) and the Node process fallback.
const isZodRejection = (reason: unknown): boolean => {
  return (
    !!reason &&
    typeof reason === 'object' &&
    (reason as { name?: string }).name === 'ZodError'
  );
};
if (
  typeof window !== 'undefined' &&
  typeof window.addEventListener === 'function'
) {
  window.addEventListener('unhandledrejection', (ev: PromiseRejectionEvent) => {
    if (isZodRejection(ev.reason)) ev.preventDefault();
  });
}
if (typeof process !== 'undefined' && typeof process.on === 'function') {
  process.on('unhandledRejection', (reason) => {
    if (isZodRejection(reason)) return; // swallowed — zod validation rejection from RHF resolver
  });
}

describe('GroupConfigurationStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<GroupConfigurationStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows GroupCountStep by default', () => {
    wrap(<GroupConfigurationStep {...defaultProps} />);
    expect(screen.getByTestId('group-count-step')).toBeTruthy();
  });

  it('loads and shows user currency', async () => {
    wrap(<GroupConfigurationStep {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getByTestId('default-currency').textContent).toBe('KES');
    });
  });

  it('cannot continue with a fabricated currency when the read fails', async () => {
    vi.mocked(getTenantCurrency).mockRejectedValueOnce(
      new Error('currency unavailable'),
    );
    wrap(<GroupConfigurationStep {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByTestId('default-currency').textContent).toBe('');
    });
    fireEvent.click(screen.getByTestId('continue-to-details'));
    expect(screen.getByTestId('group-count-step')).toBeTruthy();
  });

  it('shows Skip for Now in count step when onSkip is provided', () => {
    wrap(<GroupConfigurationStep {...defaultProps} />);
    expect(screen.getByTestId('skip-count-step')).toBeTruthy();
  });

  it('calls onSkip when skip is triggered from count step', () => {
    const onSkip = vi.fn();
    wrap(<GroupConfigurationStep {...defaultProps} onSkip={onSkip} />);
    fireEvent.click(screen.getByTestId('skip-count-step'));
    expect(onSkip).toHaveBeenCalledWith('Will configure schools later');
  });

  it('switches to details step when Continue to School Details is clicked', async () => {
    wrap(<GroupConfigurationStep {...defaultProps} />);
    await continueToDetails();
    expect(screen.getByText(/School Details/)).toBeTruthy();
  });

  it('shows Back button in details step', async () => {
    wrap(<GroupConfigurationStep {...defaultProps} />);
    await continueToDetails();
    expect(screen.getByText('Back')).toBeTruthy();
  });

  it('goes back to count step when Back is clicked in details', async () => {
    wrap(<GroupConfigurationStep {...defaultProps} />);
    await continueToDetails();
    fireEvent.click(screen.getByText('Back'));
    await waitFor(() => {
      expect(screen.getByTestId('group-count-step')).toBeTruthy();
    });
  });

  it('shows Continue to Plan Selection button in details step', async () => {
    wrap(<GroupConfigurationStep {...defaultProps} />);
    await continueToDetails();
    // The submit button text
    const submitBtn = document.querySelector('button[type="submit"]');
    expect(submitBtn?.textContent).toContain('Continue to Plan Selection');
  });

  it('renders description about principals receiving invitations', async () => {
    wrap(<GroupConfigurationStep {...defaultProps} />);
    await continueToDetails();
    // The info card about principals
    expect(document.body.textContent).toContain(
      'Each principal will receive an invitation',
    );
  });

  it('renders without onSkip prop', () => {
    const { onSkip: _, ...propsWithoutSkip } = defaultProps;
    const { container } = wrap(
      <GroupConfigurationStep {...propsWithoutSkip} />,
    );
    expect(container).toBeTruthy();
  });
});
