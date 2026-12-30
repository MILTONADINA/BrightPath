import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock('react-router-dom', () => ({ useNavigate: () => h.navigate }));
vi.mock('@/components/shared/NavBar', () => ({
  NavBar: ({ children, scrolled }: { children: ReactNode; scrolled: boolean }) => <nav data-scrolled={String(scrolled)}>{children}</nav>,
}));
vi.mock('@/components/setup/EnvironmentSetupBanner', () => ({ EnvironmentSetupBanner: () => null }));

import { IndexHero } from '@/pages/IndexHero';

describe('IndexHero', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('announces the product in a level-1 heading and passes the scroll state to the nav bar', () => {
    render(<IndexHero scrolled mobileMenuOpen={false} setMobileMenuOpen={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1, name: 'BrightPath - Modern School Management for Africa' })).toBeInTheDocument();
    expect(screen.getByRole('navigation')).toHaveAttribute('data-scrolled', 'true');
  });

  it('nav and hero Sign in go to /auth; Sign up and Get Started Free go to the school signup', () => {
    render(<IndexHero scrolled={false} mobileMenuOpen={false} setMobileMenuOpen={vi.fn()} />);
    const signIns = screen.getAllByRole('button', { name: 'Sign in' });
    expect(signIns).toHaveLength(2);
    signIns.forEach((b) => fireEvent.click(b));
    expect(h.navigate.mock.calls).toEqual([['/auth'], ['/auth']]);
    h.navigate.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    fireEvent.click(screen.getByRole('button', { name: /Get Started Free/ }));
    expect(h.navigate.mock.calls).toEqual([['/school-admin/signup'], ['/school-admin/signup']]);
  });

  it('the menu toggle opens a closed mobile menu', () => {
    const setMobileMenuOpen = vi.fn();
    render(<IndexHero scrolled={false} mobileMenuOpen={false} setMobileMenuOpen={setMobileMenuOpen} />);
    expect(screen.getAllByRole('link', { name: 'Features' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Toggle menu' }));
    expect(setMobileMenuOpen).toHaveBeenCalledWith(true);
  });

  it('the open mobile menu duplicates the links, and choosing one closes the menu', () => {
    const setMobileMenuOpen = vi.fn();
    render(<IndexHero scrolled={false} mobileMenuOpen setMobileMenuOpen={setMobileMenuOpen} />);
    const features = screen.getAllByRole('link', { name: 'Features' });
    expect(features).toHaveLength(2);
    fireEvent.click(features[1]);
    expect(setMobileMenuOpen).toHaveBeenCalledWith(false);
    const signUps = screen.getAllByRole('button', { name: 'Sign up' });
    fireEvent.click(signUps[1]);
    expect(h.navigate).toHaveBeenCalledWith('/school-admin/signup');
  });
});
