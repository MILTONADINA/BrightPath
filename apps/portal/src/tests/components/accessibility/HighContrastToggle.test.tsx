import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({
  store: new Map<string, string>(),
  toast: vi.fn(),
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/lib/auth/durable-auth-storage', () => ({
  browserStore: {
    getItem: (k: string) => h.store.get(k) ?? null,
    setItem: (k: string, v: string) => { h.store.set(k, v); },
  },
}));

import { HighContrastToggle } from '@/components/accessibility/HighContrastToggle';

describe('HighContrastToggle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.store.clear();
    document.documentElement.classList.remove('high-contrast');
  });

  it('starts off as an unpressed "Enable high contrast mode" toggle', () => {
    render(<HighContrastToggle />);
    const btn = screen.getByRole('button', { name: 'Enable high contrast mode' });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    expect(btn).toHaveTextContent('High Contrast');
    expect(document.documentElement).not.toHaveClass('high-contrast');
  });

  it('turning it on applies the high-contrast class, persists "true" and announces it', () => {
    render(<HighContrastToggle />);
    fireEvent.click(screen.getByRole('button', { name: 'Enable high contrast mode' }));
    const btn = screen.getByRole('button', { name: 'Disable high contrast mode' });
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    expect(btn).toHaveTextContent('High Contrast On');
    expect(document.documentElement).toHaveClass('high-contrast');
    expect(h.store.get('highContrast')).toBe('true');
    expect(h.toast).toHaveBeenCalledWith({ title: 'High Contrast Mode Enabled', description: 'Colors have been adjusted for better visibility' });
  });

  it('turning it off removes the class and persists "false"', () => {
    render(<HighContrastToggle />);
    fireEvent.click(screen.getByRole('button', { name: 'Enable high contrast mode' }));
    fireEvent.click(screen.getByRole('button', { name: 'Disable high contrast mode' }));
    expect(document.documentElement).not.toHaveClass('high-contrast');
    expect(h.store.get('highContrast')).toBe('false');
    expect(h.toast).toHaveBeenLastCalledWith({ title: 'High Contrast Mode Disabled', description: 'Default colors restored' });
  });

  it('restores a saved preference on mount', () => {
    h.store.set('highContrast', 'true');
    render(<HighContrastToggle />);
    expect(screen.getByRole('button', { name: 'Disable high contrast mode' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement).toHaveClass('high-contrast');
    expect(h.toast).not.toHaveBeenCalled();
  });
});
