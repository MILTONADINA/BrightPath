import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/api/profile', () => ({
  updateMyProfile: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api/onboarding', () => ({
  updateMyOnboardingState: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/constants/timezones', () => ({
  TIMEZONES: [
    { value: 'Africa/Nairobi', label: '(GMT+3) Nairobi' },
    { value: 'UTC', label: '(GMT+0) UTC' },
  ],
}));

vi.mock('@/lib/constants/locales', () => ({
  LOCALES: [
    { value: 'en-US', label: 'English (US)' },
    { value: 'fr-FR', label: 'French' },
  ],
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, placeholder, ...props }: any) => (
    <input data-testid={`input-${id || 'field'}`} id={id} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label data-testid="label" htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select onChange={(e) => onValueChange?.(e.target.value)} defaultValue={value}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children, id }: any) => <div data-testid={`select-trigger-${id || 'field'}`} id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span data-testid="select-value">{placeholder}</span>,
}));

import { ProfileStep } from '@/components/onboarding/steps/user/ProfileStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  correlationId: 'corr-test-123',
  stepNumber: 5,
  totalSteps: 6,
};

describe('ProfileStep', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<ProfileStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Complete Your Profile title', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByText('Complete Your Profile')).toBeTruthy();
  });

  it('shows card description about telling about yourself', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByText(/Tell us a bit about yourself/)).toBeTruthy();
  });

  it('renders Full Name input', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByTestId('input-fullName')).toBeTruthy();
  });

  it('renders Phone Number input', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByTestId('input-phone')).toBeTruthy();
  });

  it('shows Full Name label', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByText('Full Name *')).toBeTruthy();
  });

  it('shows Phone Number label', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByText('Phone Number (Optional)')).toBeTruthy();
  });

  it('shows Timezone label', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByText('Timezone *')).toBeTruthy();
  });

  it('shows Language label', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByText('Language *')).toBeTruthy();
  });

  it('shows Continue button', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByText('Continue')).toBeTruthy();
  });

  it('renders timezone select trigger', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByTestId('select-trigger-timezone')).toBeTruthy();
  });

  it('renders locale select trigger', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByTestId('select-trigger-locale')).toBeTruthy();
  });

  it('shows auto-detected timezone note', () => {
    wrap(<ProfileStep {...defaultProps} />);
    expect(screen.getByText(/Auto-detected from your device/)).toBeTruthy();
  });

  it('full name input has correct placeholder', () => {
    wrap(<ProfileStep {...defaultProps} />);
    const input = screen.getByTestId('input-fullName') as HTMLInputElement;
    expect(input.placeholder).toBe('John Doe');
  });
});
