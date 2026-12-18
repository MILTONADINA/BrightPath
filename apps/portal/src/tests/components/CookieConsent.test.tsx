import { beforeEach, describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CookieConsent } from '@/components/CookieConsent';

const stored = () => JSON.parse(localStorage.getItem('cookie-consent') ?? 'null') as Record<string, boolean> | null;

describe('CookieConsent', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows the consent choices when no decision is stored', () => {
    render(<CookieConsent />);
    expect(screen.getByRole('button', { name: 'Accept All' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject Optional' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Customize' })).toBeInTheDocument();
  });

  it('Accept All stores every category as granted and hides the banner', () => {
    render(<CookieConsent />);
    fireEvent.click(screen.getByRole('button', { name: 'Accept All' }));
    expect(stored()).toEqual({ essential: true, analytics: true, performance: true });
    expect(screen.queryByRole('button', { name: 'Accept All' })).toBeNull();
  });

  it('Reject Optional stores only essential cookies as granted', () => {
    render(<CookieConsent />);
    fireEvent.click(screen.getByRole('button', { name: 'Reject Optional' }));
    expect(stored()).toEqual({ essential: true, analytics: false, performance: false });
    expect(screen.queryByRole('button', { name: 'Reject Optional' })).toBeNull();
  });

  it('does not ask again once a decision is stored', () => {
    localStorage.setItem('cookie-consent', JSON.stringify({ essential: true, analytics: false, performance: false }));
    const { container } = render(<CookieConsent />);
    expect(container).toBeEmptyDOMElement();
  });
});
