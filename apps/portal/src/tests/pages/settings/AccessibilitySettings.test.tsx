import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/useAccessibility', () => ({
  useAccessibility: () => ({
    preferences: {
      large_text: false,
      high_contrast: false,
      reduce_motion: false,
      focus_indicators: true,
      keyboard_navigation: true,
      screen_reader_optimized: false,
    },
    isLoading: false,
    updatePreference: vi.fn(),
    isUpdating: false,
    error: null,
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ ...props }: any) => <input type="checkbox" data-testid="switch" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

import AccessibilitySettings from '@/pages/settings/AccessibilitySettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AccessibilitySettings (settings page)', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AccessibilitySettings />);
    expect(container).toBeTruthy();
  });

  it('renders accessibility settings cards', () => {
    const { container } = wrap(<AccessibilitySettings />);
    expect(container.querySelectorAll('[data-testid="card"]').length).toBeGreaterThan(0);
  });

  it('renders switch controls for preferences', () => {
    const { container } = wrap(<AccessibilitySettings />);
    expect(container.querySelectorAll('[data-testid="switch"]').length).toBeGreaterThan(0);
  });

  it('does not offer controls for behavior the portal does not implement', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.queryByText('Keyboard Navigation')).toBeNull();
    expect(screen.queryByText('Screen Reader Optimized')).toBeNull();
  });
});
