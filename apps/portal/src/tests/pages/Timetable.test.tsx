/**
 * Tests for Timetable page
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

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/components/timetable/ClassTimetableTab', () => ({
  ClassTimetableTab: () => <div data-testid="class-timetable-tab">ClassTimetableTab</div>,
}));

vi.mock('@/components/timetable/TeacherTimetableTab', () => ({
  TeacherTimetableTab: () => <div data-testid="teacher-timetable-tab">TeacherTimetableTab</div>,
}));

vi.mock('@/components/timetable/ManageSlotsTab', () => ({
  ManageSlotsTab: () => <div data-testid="manage-slots-tab">ManageSlotsTab</div>,
}));

import Timetable from '@/pages/Timetable';

describe('Timetable page', () => {
  it('renders the page heading', () => {
    render(<Timetable />);
    expect(screen.getByText('Timetable & Schedule')).toBeInTheDocument();
  });

  it('renders the page description', () => {
    render(<Timetable />);
    expect(screen.getByText(/Manage class schedules, periods, and teacher assignments/i)).toBeInTheDocument();
  });

  it('renders inside DashboardLayout', () => {
    render(<Timetable />);
    expect(screen.getByTestId('dashboard-layout')).toBeInTheDocument();
  });

  it('renders all tab triggers', () => {
    render(<Timetable />);
    expect(screen.getByTestId('tab-trigger-class')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-teacher')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-manage')).toBeInTheDocument();
  });

  it('renders child tab components', () => {
    render(<Timetable />);
    expect(screen.getByTestId('class-timetable-tab')).toBeInTheDocument();
    expect(screen.getByTestId('teacher-timetable-tab')).toBeInTheDocument();
    expect(screen.getByTestId('manage-slots-tab')).toBeInTheDocument();
  });

  it('renders tab trigger labels', () => {
    render(<Timetable />);
    // Full text versions
    expect(screen.getByText('Class Timetables')).toBeInTheDocument();
    expect(screen.getByText('Teacher Schedules')).toBeInTheDocument();
    expect(screen.getByText('Manage Slots')).toBeInTheDocument();
  });

  it('renders short tab labels', () => {
    render(<Timetable />);
    expect(screen.getByText('Class')).toBeInTheDocument();
    expect(screen.getByText('Teachers')).toBeInTheDocument();
    expect(screen.getByText('Slots')).toBeInTheDocument();
  });

  it('renders tab content areas', () => {
    render(<Timetable />);
    expect(screen.getByTestId('tab-content-class')).toBeInTheDocument();
    expect(screen.getByTestId('tab-content-teacher')).toBeInTheDocument();
    expect(screen.getByTestId('tab-content-manage')).toBeInTheDocument();
  });

  it('renders tabs container', () => {
    render(<Timetable />);
    expect(screen.getByTestId('tabs')).toBeInTheDocument();
    expect(screen.getByTestId('tabs-list')).toBeInTheDocument();
  });
});
