/**
 * Tests for NotFound (404) page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

let mockProfile: Record<string, unknown> | null = null;
let mockHasRole = vi.fn((_r: string) => false);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: mockProfile,
    hasRole: mockHasRole,
  }),
}));

import NotFound from '@/pages/NotFound';

describe('NotFound page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockProfile = { id: 'u1', tenant_id: 't1' };
    mockHasRole = vi.fn((_r: string) => false);
  });

  const renderPage = () => render(<MemoryRouter><NotFound /></MemoryRouter>);

  it('renders the 404 code and message', () => {
    renderPage();
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText('Page not found')).toBeInTheDocument();
  });

  it('shows helpful guidance text', () => {
    renderPage();
    expect(screen.getByText(/doesn't exist or has been moved/i)).toBeInTheDocument();
    expect(screen.getByText(/Check the URL for typos/i)).toBeInTheDocument();
  });

  it('renders Go to Dashboard button', () => {
    renderPage();
    expect(screen.getByText('Go to Dashboard')).toBeInTheDocument();
  });

  it('renders Go Back button', () => {
    renderPage();
    expect(screen.getByText('Go Back')).toBeInTheDocument();
  });

  it('renders Home link', () => {
    renderPage();
    expect(screen.getByText('Home')).toBeInTheDocument();
  });

  it('navigates to dashboard for admin role', () => {
    mockHasRole = vi.fn((r: string) => r === 'admin');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('navigates to teacher dashboard for teacher role', () => {
    mockHasRole = vi.fn((r: string) => r === 'teacher');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/teacher/dashboard');
  });

  it('navigates to parent dashboard for parent role', () => {
    mockHasRole = vi.fn((r: string) => r === 'parent');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/parent/dashboard');
  });

  it('navigates to student dashboard for student role', () => {
    mockHasRole = vi.fn((r: string) => r === 'student');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/student/dashboard');
  });

  it('navigates to / when no profile', () => {
    mockProfile = null;
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('calls navigate(-1) for Go Back', () => {
    renderPage();
    fireEvent.click(screen.getByText('Go Back'));
    expect(mockNavigate).toHaveBeenCalledWith(-1);
  });

  it('shows what you can do list', () => {
    renderPage();
    expect(screen.getByText('What you can do:')).toBeInTheDocument();
    expect(screen.getByText(/Check if the URL is correct/i)).toBeInTheDocument();
    expect(screen.getByText(/Return to your dashboard/i)).toBeInTheDocument();
  });

  it('navigates to principal dashboard', () => {
    mockHasRole = vi.fn((r: string) => r === 'principal');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/principal/dashboard');
  });

  it('navigates to owner dashboard', () => {
    mockHasRole = vi.fn((r: string) => r === 'owner');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });
});
