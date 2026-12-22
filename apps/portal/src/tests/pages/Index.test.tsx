import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const navigate = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigate };
});

import Index from '@/pages/Index';

const renderIt = () => render(<MemoryRouter><Index /></MemoryRouter>);

beforeEach(() => navigate.mockReset());

describe('Index launcher', () => {
  it('shows a level-1 heading and the two onboarding paths plus sign in', () => {
    renderIt();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set up my school — create your school account' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "I have an invitation — join your school's team" })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Already have an account? Sign In' })).toBeInTheDocument();
  });

  it('routes each choice to its own destination', () => {
    renderIt();
    fireEvent.click(screen.getByRole('button', { name: /Set up my school/ }));
    expect(navigate).toHaveBeenLastCalledWith('/school-admin/signup');
    fireEvent.click(screen.getByRole('button', { name: /I have an invitation/ }));
    expect(navigate).toHaveBeenLastCalledWith('/accept-invitation');
    fireEvent.click(screen.getByRole('button', { name: /Sign In/ }));
    expect(navigate).toHaveBeenLastCalledWith('/auth');
    expect(navigate).toHaveBeenCalledTimes(3);
  });

  it('opens the marketing site in a new tab with noopener', () => {
    renderIt();
    const link = screen.getByRole('link', { name: /Learn more about BrightPath/ });
    expect(link).toHaveAttribute('href', 'https://marketing-plum-sigma.vercel.app');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
