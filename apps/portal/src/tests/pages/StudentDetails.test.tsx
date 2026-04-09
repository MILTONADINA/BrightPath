/**
 * Tests for StudentDetails page
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ id: 'stu-abc123' }),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

import StudentDetails from '@/pages/StudentDetails';

describe('StudentDetails page', () => {
  it('renders without crash', () => {
    render(<StudentDetails />);
    expect(screen.getByText('Student Details')).toBeInTheDocument();
  });

  it('shows student ID from params', () => {
    render(<StudentDetails />);
    expect(screen.getByText('ID: stu-abc123')).toBeInTheDocument();
  });

  it('shows tabs for overview, academics, finance, documents', () => {
    render(<StudentDetails />);
    expect(screen.getByText('Overview')).toBeInTheDocument();
    expect(screen.getByText('Academics')).toBeInTheDocument();
    expect(screen.getByText('Finance')).toBeInTheDocument();
    expect(screen.getByText('Documents')).toBeInTheDocument();
  });

  it('shows Personal Information card in overview tab', () => {
    render(<StudentDetails />);
    expect(screen.getByText('Personal Information')).toBeInTheDocument();
    expect(screen.getByText('Student bio-data and contact details')).toBeInTheDocument();
  });

  it('shows placeholder text in overview', () => {
    render(<StudentDetails />);
    expect(screen.getByText('Student profile details will appear here.')).toBeInTheDocument();
  });
});
