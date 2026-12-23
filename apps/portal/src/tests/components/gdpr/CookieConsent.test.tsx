import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';

const store = vi.hoisted(() => ({
  data: new Map<string, string>(),
  setItem: vi.fn<(key: string, value: string) => void>(),
}));

vi.mock('@/lib/auth/durable-auth-storage', () => ({
  browserStore: {
    getItem: (key: string) => store.data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.setItem(key, value);
      store.data.set(key, value);
    },
  },
}));

import { CookieConsent } from '@/components/gdpr/CookieConsent';

function showBanner() {
  render(<CookieConsent />);
  act(() => {
    vi.advanceTimersByTime(1000);
  });
}

function savedPreferences(): unknown {
  const raw = store.data.get('cookiePreferences');
  return raw === undefined ? undefined : JSON.parse(raw);
}

beforeEach(() => {
  vi.useFakeTimers();
  store.data.clear();
  store.setItem.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('CookieConsent', () => {
  it('appears after one second as a labelled modal dialog when no consent is stored', () => {
    render(<CookieConsent />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    const dialog = screen.getByRole('dialog', { name: 'Cookie Preferences' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('We use cookies to enhance your experience and analyze site usage.');
  });

  it('never appears once consent has been recorded', () => {
    store.data.set('cookieConsent', 'true');
    store.data.set('cookiePreferences', JSON.stringify({ necessary: true, functional: false, analytics: true, marketing: false }));
    render(<CookieConsent />);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Accept All stores consent with every category enabled and closes the banner', () => {
    showBanner();
    fireEvent.click(screen.getByRole('button', { name: 'Accept All' }));
    expect(store.setItem).toHaveBeenCalledWith('cookieConsent', 'true');
    expect(savedPreferences()).toEqual({ necessary: true, functional: true, analytics: true, marketing: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Reject All stores consent with only necessary cookies enabled', () => {
    showBanner();
    fireEvent.click(screen.getByRole('button', { name: 'Reject All' }));
    expect(savedPreferences()).toEqual({ necessary: true, functional: false, analytics: false, marketing: false });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Customize shows per-category checkboxes with necessary locked on, and saves the chosen set', () => {
    showBanner();
    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));
    const necessary = screen.getByRole('checkbox', { name: 'Necessary Cookies (Required)' });
    expect(necessary).toBeChecked();
    expect(necessary).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Functional Cookies' })).toBeChecked();
    const analytics = screen.getByRole('checkbox', { name: 'Analytics Cookies' });
    expect(analytics).not.toBeChecked();
    fireEvent.click(analytics);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Functional Cookies' }));
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    fireEvent.click(screen.getByRole('button', { name: 'Save Preferences' }));
    expect(savedPreferences()).toEqual({ necessary: true, functional: false, analytics: true, marketing: false });
  });

  it('Back returns to the summary actions without saving anything', () => {
    showBanner();
    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Accept All' })).toBeInTheDocument();
    expect(store.setItem).not.toHaveBeenCalled();
  });

  it('the labelled close button hides the banner without recording consent', () => {
    showBanner();
    fireEvent.click(screen.getByRole('button', { name: 'Close cookie banner' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store.setItem).not.toHaveBeenCalled();
  });
});
