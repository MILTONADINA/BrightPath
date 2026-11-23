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
    expect(screen.getByRole('heading', { level: 1, name: 'Timetable' })).toBeInTheDocument();
  });

  it('renders the page description', () => {
    render(<Timetable />);
    expect(screen.getByRole('status')).toHaveTextContent('Not available in this release.');
  });

  it('renders inside DashboardLayout', () => {
    render(<Timetable />);
    expect(screen.getByTestId('dashboard-layout')).toBeInTheDocument();
  });

  it('does not offer deferred tab triggers', () => {
    render(<Timetable />);
    expect(screen.queryByTestId('tab-trigger-class')).toBeNull();
    expect(screen.queryByTestId('tab-trigger-teacher')).toBeNull();
    expect(screen.queryByTestId('tab-trigger-manage')).toBeNull();
  });

  it('does not mount deferred child tab components', () => {
    render(<Timetable />);
    expect(screen.queryByTestId('class-timetable-tab')).toBeNull();
    expect(screen.queryByTestId('teacher-timetable-tab')).toBeNull();
    expect(screen.queryByTestId('manage-slots-tab')).toBeNull();
  });

  it('does not advertise deferred authoring journeys', () => {
    render(<Timetable />);
    // Full text versions
    expect(screen.queryByText('Class Timetables')).toBeNull();
    expect(screen.queryByText('Teacher Schedules')).toBeNull();
    expect(screen.queryByText('Manage Slots')).toBeNull();
  });

  it('does not advertise deferred short tab labels', () => {
    render(<Timetable />);
    expect(screen.queryByText('Class')).toBeNull();
    expect(screen.queryByText('Teachers')).toBeNull();
    expect(screen.queryByText('Slots')).toBeNull();
  });

  it('keeps deferred tab content unmounted', () => {
    render(<Timetable />);
    expect(screen.queryByTestId('tab-content-class')).toBeNull();
    expect(screen.queryByTestId('tab-content-teacher')).toBeNull();
    expect(screen.queryByTestId('tab-content-manage')).toBeNull();
  });

  it('keeps the deferred tabs container unmounted', () => {
    render(<Timetable />);
    expect(screen.queryByTestId('tabs')).toBeNull();
    expect(screen.queryByTestId('tabs-list')).toBeNull();
  });
});
