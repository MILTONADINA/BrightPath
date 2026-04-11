import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

import { WhiteLabelColorsTab } from '@/pages/platform/WhiteLabelColorsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockConfig = {
  platform_name: 'TestPlatform',
  platform_tagline: 'Learning for all',
  primary_color: '#1976d2',
  secondary_color: '#dc004e',
  accent_color: '#ff9800',
  enable_custom_domains: false,
  default_domain: 'example.com',
  footer_text: 'Footer text',
  support_email: 'support@example.com',
  support_phone: '+254700000000',
};

describe('WhiteLabelColorsTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <WhiteLabelColorsTab config={mockConfig} onChange={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders Color Scheme heading', () => {
    const { getByText } = wrap(
      <WhiteLabelColorsTab config={mockConfig} onChange={vi.fn()} />
    );
    expect(getByText('Color Scheme')).toBeTruthy();
  });

  it('renders color field labels', () => {
    const { getByText } = wrap(
      <WhiteLabelColorsTab config={mockConfig} onChange={vi.fn()} />
    );
    expect(getByText('Primary Color')).toBeTruthy();
    expect(getByText('Secondary Color')).toBeTruthy();
    expect(getByText('Accent Color')).toBeTruthy();
  });

  it('renders preview section', () => {
    const { getByText } = wrap(
      <WhiteLabelColorsTab config={mockConfig} onChange={vi.fn()} />
    );
    expect(getByText('Preview')).toBeTruthy();
    expect(getByText('Primary')).toBeTruthy();
    expect(getByText('Secondary')).toBeTruthy();
    expect(getByText('Accent')).toBeTruthy();
  });

  it('renders custom CSS label', () => {
    const { getByText } = wrap(
      <WhiteLabelColorsTab config={mockConfig} onChange={vi.fn()} />
    );
    expect(getByText('Custom CSS (optional)')).toBeTruthy();
  });

  it('renders color inputs for each color', () => {
    const { getAllByTestId } = wrap(
      <WhiteLabelColorsTab config={mockConfig} onChange={vi.fn()} />
    );
    // 2 inputs per color (color picker + text) = 6 total
    expect(getAllByTestId('input').length).toBeGreaterThanOrEqual(6);
  });
});
