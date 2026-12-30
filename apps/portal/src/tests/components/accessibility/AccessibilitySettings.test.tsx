import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const a11y = vi.hoisted(() => ({
  state: {
    preferences: { high_contrast: false, large_text: false, reduce_motion: false },
    isUpdating: false,
  },
  updatePreference: vi.fn(),
}));

vi.mock('@/hooks/useAccessibility', () => ({
  useAccessibility: () => ({ ...a11y.state, updatePreference: a11y.updatePreference }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children }: any) => <div data-testid="card-desc">{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ id, checked, disabled, onCheckedChange }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      data-testid={`switch-${id}`}
      readOnly={!onCheckedChange}
    />
  ),
}));

import { AccessibilitySettings } from '@/components/accessibility/AccessibilitySettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('AccessibilitySettings', () => {
  it('saves exactly the toggled preference for each switch', () => {
    a11y.updatePreference.mockClear();
    wrap(<AccessibilitySettings />);
    fireEvent.click(screen.getByTestId('switch-high-contrast'));
    expect(a11y.updatePreference).toHaveBeenLastCalledWith({ high_contrast: true });
    fireEvent.click(screen.getByTestId('switch-large-text'));
    expect(a11y.updatePreference).toHaveBeenLastCalledWith({ large_text: true });
    fireEvent.click(screen.getByTestId('switch-reduced-motion'));
    expect(a11y.updatePreference).toHaveBeenLastCalledWith({ reduce_motion: true });
    expect(a11y.updatePreference).toHaveBeenCalledTimes(3);
  });

  it('shows Accessibility Settings heading', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByText('Accessibility Settings')).toBeInTheDocument();
  });

  it('shows High Contrast Mode section', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByText('High Contrast Mode')).toBeInTheDocument();
  });

  it('shows Large Text section', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByText('Large Text')).toBeInTheDocument();
  });

  it('shows Reduced Motion section', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByText('Reduced Motion')).toBeInTheDocument();
  });

  it('renders high contrast switch unchecked by default', () => {
    wrap(<AccessibilitySettings />);
    const switchEl = screen.getByTestId('switch-high-contrast');
    expect(switchEl).not.toBeChecked();
  });

  it('renders large text switch', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByTestId('switch-large-text')).toBeInTheDocument();
  });

  it('renders reduced motion switch', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByTestId('switch-reduced-motion')).toBeInTheDocument();
  });

  it('renders all three cards', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getAllByTestId('card')).toHaveLength(3);
  });

  it('shows Enable High Contrast label', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByText('Enable High Contrast')).toBeInTheDocument();
  });

  it('shows Enable Large Text label', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByText('Enable Large Text')).toBeInTheDocument();
  });

  it('shows Enable Reduced Motion label', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByText('Enable Reduced Motion')).toBeInTheDocument();
  });

  it('reflects saved preferences as checked switches and locks them while an update is in flight', () => {
    a11y.state = {
      preferences: { high_contrast: true, large_text: true, reduce_motion: true },
      isUpdating: true,
    };
    try {
      wrap(<AccessibilitySettings />);
      for (const id of ['high-contrast', 'large-text', 'reduced-motion']) {
        expect(screen.getByTestId(`switch-${id}`)).toBeChecked();
        expect(screen.getByTestId(`switch-${id}`)).toBeDisabled();
      }
    } finally {
      a11y.state = {
        preferences: { high_contrast: false, large_text: false, reduce_motion: false },
        isUpdating: false,
      };
    }
  });

  it('shows description for high contrast', () => {
    wrap(<AccessibilitySettings />);
    expect(screen.getByText('Increase contrast for better visibility')).toBeInTheDocument();
  });
});
