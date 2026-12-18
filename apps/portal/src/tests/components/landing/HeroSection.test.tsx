import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const nav = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => nav.navigate };
});

import { HeroSection } from '@/components/landing/HeroSection';

describe('HeroSection', () => {
  beforeEach(() => nav.navigate.mockReset());

  it('shows the headline naming Africa', () => {
    render(<HeroSection />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Modern School\s*management for\s*Africa/);
  });

  it('sends "Get Started Free" to school-admin signup and "Sign in" to /auth', () => {
    render(<HeroSection />);
    fireEvent.click(screen.getByRole('button', { name: /Get Started Free/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(nav.navigate.mock.calls).toEqual([['/school-admin/signup'], ['/auth']]);
  });
});
