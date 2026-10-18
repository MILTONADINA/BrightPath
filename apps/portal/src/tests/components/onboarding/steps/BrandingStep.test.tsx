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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/api/onboarding', () => ({
  getMyOnboardingState: vi.fn(),
}));

vi.mock('@/lib/api/tenant', () => ({
  fetchTenantConfigTable: vi.fn(),
  updateTenantConfig: vi.fn(),
}));

vi.mock('@/lib/accessibility/contrast-validator', () => ({
  validateContrast: vi.fn().mockReturnValue({ passes: true, isCritical: false, message: 'Good contrast' }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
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
    <button type={type || 'button'} onClick={onClick} disabled={disabled} data-variant={variant}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/onboarding/steps/ColorPickerField', () => ({
  ColorPickerField: ({
    id,
    label,
    onColorChange,
    onTextChange,
  }: {
    id: string;
    label: string;
    onColorChange: (v: string) => void;
    onTextChange: (v: string) => void;
  }) => (
    <div data-testid={`color-field-${id}`}>
      <label>{label}</label>
      <input
        data-testid={`color-input-${id}`}
        type="color"
        onChange={e => onColorChange(e.target.value)}
      />
      <input
        data-testid={`text-input-${id}`}
        type="text"
        onChange={e => onTextChange(e.target.value)}
      />
    </div>
  ),
}));

vi.mock('@/components/onboarding/steps/BrandingPreview', () => ({
  BrandingPreview: ({
    primaryColor,
    secondaryColor,
    accentColor,
  }: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    activeFilled: string;
    onSetActiveFilled: (v: string) => void;
  }) => (
    <div data-testid="branding-preview">
      <span data-testid="preview-primary">{primaryColor}</span>
      <span data-testid="preview-secondary">{secondaryColor}</span>
      <span data-testid="preview-accent">{accentColor}</span>
    </div>
  ),
}));

import { BrandingStep } from '@/components/onboarding/steps/BrandingStep';
import { getMyOnboardingState } from '@/lib/api/onboarding';
import { fetchTenantConfigTable, updateTenantConfig } from '@/lib/api/tenant';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  onSkip: vi.fn(),
  correlationId: 'corr-456',
  stepNumber: 1,
  totalSteps: 10,
};

describe('BrandingStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getMyOnboardingState).mockResolvedValue({ tenant_id: 'tenant-1' } as never);
    vi.mocked(fetchTenantConfigTable).mockResolvedValue({
      id: 'row-1', tenant_id: 'tenant-1', language: 'sw', existing_flag: true,
    } as never);
    vi.mocked(updateTenantConfig).mockResolvedValue({} as never);
  });

  it('renders without crashing', () => {
    const { container } = wrap(<BrandingStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Customize Your Branding title', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByText('Customize Your Branding')).toBeTruthy();
  });

  it('shows description text', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByText(/primary and secondary theme colors/)).toBeTruthy();
  });

  it('renders primary color field', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByTestId('color-field-primaryColor')).toBeTruthy();
  });

  it('renders secondary color field', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByTestId('color-field-secondaryColor')).toBeTruthy();
  });

  it('does not offer an unsupported accent color field', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.queryByTestId('color-field-accentColor')).toBeNull();
  });

  it('renders BrandingPreview component', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByTestId('branding-preview')).toBeTruthy();
  });

  it('shows Primary Color label', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByText('Primary Color')).toBeTruthy();
  });

  it('shows Secondary Color label', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByText('Secondary Color')).toBeTruthy();
  });

  it('does not label an unsupported Accent Color control', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.queryByText('Accent Color')).toBeNull();
  });

  it('shows Save & Continue button', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByText('Save & Continue')).toBeTruthy();
  });

  it('shows Skip for Now button when onSkip is provided', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByText('Skip for Now')).toBeTruthy();
  });

  it('calls onSkip when Skip for Now is clicked', () => {
    const onSkip = vi.fn();
    wrap(<BrandingStep {...defaultProps} onSkip={onSkip} />);
    fireEvent.click(screen.getByText('Skip for Now'));
    expect(onSkip).toHaveBeenCalledWith('Using default branding');
  });

  it('writes authoritative tenant colors, preserves unrelated config, and then advances', async () => {
    const onNext = vi.fn();
    wrap(<BrandingStep {...defaultProps} onNext={onNext} />);
    const form = document.querySelector('form');
    expect(form).toBeTruthy();
    fireEvent.submit(form!);
    await waitFor(() => {
      expect(onNext).toHaveBeenCalled();
    });
    expect(updateTenantConfig).toHaveBeenCalledWith('tenant-1', {
      language: 'sw',
      existing_flag: true,
      primary_color: '#0066cc',
      secondary_color: '#4f46e5',
    });
  });

  it('does not show Skip button when onSkip is not provided', () => {
    const { onSkip: _, ...propsWithoutSkip } = defaultProps;
    wrap(<BrandingStep {...propsWithoutSkip} />);
    expect(screen.queryByText('Skip for Now')).toBeNull();
  });

  it('shows default primary color in preview', () => {
    wrap(<BrandingStep {...defaultProps} />);
    expect(screen.getByTestId('preview-primary').textContent).toBe('#0066cc');
  });
});
