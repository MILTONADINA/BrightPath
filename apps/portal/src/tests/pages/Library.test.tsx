/**
 * Tests for Library page
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/components/library/LibraryManagementTab', () => ({
  LibraryManagementTab: () => <div data-testid="library-mgmt">Library Management</div>,
}));

vi.mock('@/components/library/CourseMaterialsTab', () => ({
  // Rendered body uses a distinct label so it doesn't collide with the
  // "Course Materials" tab trigger when the test queries by visible text.
  CourseMaterialsTab: () => <div data-testid="course-materials">Course Materials Tab Body</div>,
}));

vi.mock('@/components/library/BookIssuesTab', () => ({
  BookIssuesTab: () => <div data-testid="book-issues">Book Issues</div>,
}));

vi.mock('@/components/library/OverdueBooksTab', () => ({
  OverdueBooksTab: () => <div data-testid="overdue-books">Overdue Books</div>,
}));

vi.mock('@/components/library/LibraryStatisticsTab', () => ({
  LibraryStatisticsTab: () => <div data-testid="library-stats">Library Statistics</div>,
}));

import Library from '@/pages/Library';

describe('Library page', () => {
  it('renders without crash', () => {
    render(<Library />);
    expect(screen.getByText('Library Management')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<Library />);
    expect(screen.getByText('Manage books, track borrowing, and monitor library operations')).toBeInTheDocument();
  });

  it('shows all tab triggers', () => {
    render(<Library />);
    expect(screen.getByText('Course Materials')).toBeInTheDocument();
    expect(screen.getByText('Books & Inventory')).toBeInTheDocument();
    expect(screen.getByText('Book Issues')).toBeInTheDocument();
    expect(screen.getByText('Overdue Books')).toBeInTheDocument();
    expect(screen.getByText('Statistics')).toBeInTheDocument();
  });

  it('renders CourseMaterialsTab by default', () => {
    render(<Library />);
    expect(screen.getByTestId('course-materials')).toBeInTheDocument();
  });
});
