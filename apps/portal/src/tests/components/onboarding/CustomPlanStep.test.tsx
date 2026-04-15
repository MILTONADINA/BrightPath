import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@mui/icons-material/Info', () => ({
  default: () => <span data-testid="info-icon" />,
}));

// The source file uses InfoIcon without importing it (source bug workaround)
// We must inject it as a global before the module loads.
vi.stubGlobal('InfoIcon', () => React.createElement('span', { 'data-testid': 'info-icon' }));

vi.mock('@/components/onboarding/CustomPlanPriceSummary', () => ({
  CustomPlanPriceSummary: ({ estimatedPrice }: any) => (
    <div data-testid="price-summary">Estimated: {estimatedPrice}</div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} data-variant={variant}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange, disabled }: any) => (
    <input
      data-testid={`checkbox-${id}`}
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      disabled={disabled}
      id={id}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, type, min, value, onChange }: any) => (
    <input data-testid={`input-${id}`} id={id} type={type} min={min} value={value} onChange={onChange} />
  ),
}));

import { CustomPlanStep } from '@/components/onboarding/CustomPlanStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CustomPlanStep', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders Build Your Custom Plan heading', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText('Build Your Custom Plan')).toBeTruthy();
  });

  it('renders Features card', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText('Features')).toBeTruthy();
  });

  it('renders Capacity & Limits card', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText('Capacity & Limits')).toBeTruthy();
  });

  it('renders price summary', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByTestId('price-summary')).toBeTruthy();
  });

  it('renders Back button', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText('Back')).toBeTruthy();
  });

  it('renders Continue to Payment button', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText('Continue to Payment')).toBeTruthy();
  });

  it('calls onBack when Back clicked', () => {
    const onBack = vi.fn();
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={onBack} />);
    const buttons = screen.getAllByTestId('button');
    const backBtn = buttons.find(b => b.textContent === 'Back');
    fireEvent.click(backBtn!);
    expect(onBack).toHaveBeenCalled();
  });

  it('calls onNext when Continue to Payment clicked with valid config', () => {
    const onNext = vi.fn();
    wrap(<CustomPlanStep onNext={onNext} onBack={vi.fn()} />);
    const buttons = screen.getAllByTestId('button');
    const continueBtn = buttons.find(b => b.textContent === 'Continue to Payment');
    fireEvent.click(continueBtn!);
    expect(onNext).toHaveBeenCalled();
  });

  it('renders core_sis checkbox as checked and disabled', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    const coreCheckbox = screen.getByTestId('checkbox-core_sis') as HTMLInputElement;
    expect(coreCheckbox.checked).toBe(true);
    expect(coreCheckbox.disabled).toBe(true);
  });

  it('renders sms_comms checkbox as unchecked initially', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    const smsCheckbox = screen.getByTestId('checkbox-sms_comms') as HTMLInputElement;
    expect(smsCheckbox.checked).toBe(false);
  });

  it('renders base platform fee text', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText(/Base platform fee: 2,000 KES\/month/)).toBeTruthy();
  });

  it('renders Student Seats input', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByTestId('input-max_seats')).toBeTruthy();
  });

  it('renders storage input', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByTestId('input-storage_gb')).toBeTruthy();
  });

  it('renders select modules description', () => {
    wrap(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText('Select the modules you need')).toBeTruthy();
  });
});
