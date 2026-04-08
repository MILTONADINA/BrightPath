/**
 * Tests for Forbidden (403) page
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

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children, fallback }: { children: React.ReactNode; fallback?: React.ReactNode; featureKey?: string; permission?: string }) => (
    <>{children || fallback}</>
  ),
}));

import Forbidden from '@/pages/Forbidden';

describe('Forbidden page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockProfile = { id: 'u1', tenant_id: 't1' };
    mockHasRole = vi.fn((_r: string) => false);
  });

  const renderPage = () => render(<MemoryRouter><Forbidden /></MemoryRouter>);

  it('renders the 403 code and access denied message', () => {
    renderPage();
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.getByText('Access denied')).toBeInTheDocument();
  });

  it('shows the permission denied alert', () => {
    renderPage();
    expect(screen.getByText(/don't have permission/i)).toBeInTheDocument();
  });

  it('shows additional permissions message', () => {
    renderPage();
    expect(screen.getByText(/requires additional permissions/i)).toBeInTheDocument();
  });

  it('renders Go to Dashboard button', () => {
    renderPage();
    expect(screen.getByText('Go to Dashboard')).toBeInTheDocument();
  });

  it('renders Go Back button', () => {
    renderPage();
    expect(screen.getByText('Go Back')).toBeInTheDocument();
  });

  it('navigates to dashboard for admin role', () => {
    mockHasRole = vi.fn((r: string) => r === 'admin');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('navigates to teacher dashboard for teacher', () => {
    mockHasRole = vi.fn((r: string) => r === 'teacher');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/teacher/dashboard');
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

  it('shows help section', () => {
    renderPage();
    expect(screen.getByText('Need help?')).toBeInTheDocument();
    expect(screen.getByText(/Contact your administrator/i)).toBeInTheDocument();
    // "Upgrade your plan" appears in both the help section and the upgrade CTA
    expect(screen.getAllByText(/Upgrade your plan/i).length).toBeGreaterThanOrEqual(1);
  });

  it('shows upgrade CTA with View Plans link', () => {
    renderPage();
    expect(screen.getByText('Unlock this feature')).toBeInTheDocument();
    expect(screen.getByText('View Plans')).toBeInTheDocument();
  });

  it('navigates to student dashboard for student', () => {
    mockHasRole = vi.fn((r: string) => r === 'student');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/student/dashboard');
  });

  it('navigates to parent dashboard for parent', () => {
    mockHasRole = vi.fn((r: string) => r === 'parent');
    renderPage();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/parent/dashboard');
  });
});
