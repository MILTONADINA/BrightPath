/**
 * Tests for Grades page
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-trigger-${value}`}>{children}</button>,
}));

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/grades/AssessmentsTab', () => ({
  AssessmentsTab: () => <div data-testid="assessments-tab">AssessmentsTab</div>,
}));

vi.mock('@/components/grades/GradeEntryTab', () => ({
  GradeEntryTab: () => <div data-testid="grade-entry-tab">GradeEntryTab</div>,
}));

vi.mock('@/components/grades/StudentGradesView', () => ({
  StudentGradesView: () => <div data-testid="student-grades-view">StudentGradesView</div>,
}));

import Grades from '@/pages/Grades';

describe('Grades page', () => {
  it('renders the page heading', () => {
    render(<Grades />);
    expect(screen.getByText('Grades & Assessments')).toBeInTheDocument();
  });

  it('renders the page description', () => {
    render(<Grades />);
    expect(screen.getByText(/Manage exams, tests, and student grades/i)).toBeInTheDocument();
  });

  it('renders all tab triggers', () => {
    render(<Grades />);
    expect(screen.getByTestId('tab-trigger-assessments')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-grade-entry')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-my-grades')).toBeInTheDocument();
  });

  it('renders child tab components', () => {
    render(<Grades />);
    expect(screen.getByTestId('assessments-tab')).toBeInTheDocument();
    expect(screen.getByTestId('grade-entry-tab')).toBeInTheDocument();
    expect(screen.getByTestId('student-grades-view')).toBeInTheDocument();
  });

  it('renders tabs container with default value', () => {
    render(<Grades />);
    const tabs = screen.getByTestId('tabs');
    expect(tabs).toBeInTheDocument();
  });

  it('renders tabs list', () => {
    render(<Grades />);
    expect(screen.getByTestId('tabs-list')).toBeInTheDocument();
  });

  it('renders tab content areas', () => {
    render(<Grades />);
    expect(screen.getByTestId('tab-content-assessments')).toBeInTheDocument();
    expect(screen.getByTestId('tab-content-grade-entry')).toBeInTheDocument();
    expect(screen.getByTestId('tab-content-my-grades')).toBeInTheDocument();
  });
});
