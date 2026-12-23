import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    'aria-pressed': ariaPressed,
    variant,
    style,
    title,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    'aria-pressed'?: boolean;
    variant?: string;
    style?: React.CSSProperties;
    title?: string;
  }) => (
    <button
      data-testid={`btn-${typeof children === 'string' ? children.toLowerCase().replace(/\s/g, '-') : 'btn'}`}
      onClick={onClick}
      aria-pressed={ariaPressed}
      data-variant={variant}
      style={style}
      title={title}
    >
      {children}
    </button>
  ),
}));

import { BrandingPreview } from '@/components/onboarding/steps/BrandingPreview';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  primaryColor: '#0066cc',
  secondaryColor: '#4f46e5',
  accentColor: '#db2777',
  activeFilled: 'primary' as const,
  onSetActiveFilled: vi.fn(),
};

describe('BrandingPreview', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('shows Preview title', () => {
    wrap(<BrandingPreview {...defaultProps} />);
    expect(screen.getByText('Preview')).toBeTruthy();
  });

  it('shows Primary color label', () => {
    wrap(<BrandingPreview {...defaultProps} />);
    expect(screen.getByText('Primary')).toBeTruthy();
  });

  it('shows Secondary color label', () => {
    wrap(<BrandingPreview {...defaultProps} />);
    expect(screen.getByText('Secondary')).toBeTruthy();
  });

  it('shows Accent color label', () => {
    wrap(<BrandingPreview {...defaultProps} />);
    expect(screen.getByText('Accent')).toBeTruthy();
  });

  it('shows Primary Button', () => {
    wrap(<BrandingPreview {...defaultProps} />);
    expect(screen.getByText('Primary Button')).toBeTruthy();
  });

  it('shows Secondary Button', () => {
    wrap(<BrandingPreview {...defaultProps} />);
    expect(screen.getByText('Secondary Button')).toBeTruthy();
  });

  it('calls onSetActiveFilled with "primary" when Primary Button is clicked', () => {
    const onSetActiveFilled = vi.fn();
    wrap(<BrandingPreview {...defaultProps} onSetActiveFilled={onSetActiveFilled} />);
    fireEvent.click(screen.getByText('Primary Button'));
    expect(onSetActiveFilled).toHaveBeenCalledWith('primary');
  });

  it('calls onSetActiveFilled with "secondary" when Secondary Button is clicked', () => {
    const onSetActiveFilled = vi.fn();
    wrap(<BrandingPreview {...defaultProps} onSetActiveFilled={onSetActiveFilled} />);
    fireEvent.click(screen.getByText('Secondary Button'));
    expect(onSetActiveFilled).toHaveBeenCalledWith('secondary');
  });

  it('Primary Button has aria-pressed=true when activeFilled is primary', () => {
    wrap(<BrandingPreview {...defaultProps} activeFilled="primary" />);
    const primaryBtn = screen.getByText('Primary Button').closest('button');
    expect(primaryBtn?.getAttribute('aria-pressed')).toBe('true');
  });

  it('Secondary Button has aria-pressed=false when activeFilled is primary', () => {
    wrap(<BrandingPreview {...defaultProps} activeFilled="primary" />);
    const secondaryBtn = screen.getByText('Secondary Button').closest('button');
    expect(secondaryBtn?.getAttribute('aria-pressed')).toBe('false');
  });

  it('marks Secondary Button pressed and Primary Button unpressed when activeFilled=secondary', () => {
    wrap(<BrandingPreview {...defaultProps} activeFilled="secondary" />);
    expect(screen.getByText('Secondary Button').closest('button')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Primary Button').closest('button')).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows card container', () => {
    wrap(<BrandingPreview {...defaultProps} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders three color preview boxes (Primary/Secondary/Accent)', () => {
    wrap(<BrandingPreview {...defaultProps} />);
    const primaryLabel = screen.getByText('Primary');
    const secondaryLabel = screen.getByText('Secondary');
    const accentLabel = screen.getByText('Accent');
    expect(primaryLabel).toBeTruthy();
    expect(secondaryLabel).toBeTruthy();
    expect(accentLabel).toBeTruthy();
  });
});
