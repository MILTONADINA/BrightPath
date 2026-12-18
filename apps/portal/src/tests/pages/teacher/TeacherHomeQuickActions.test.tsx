import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ComponentProps } from 'react';

const nav = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => nav.navigate };
});

import { QuickActionsAndStats } from '@/pages/teacher/TeacherHomeQuickActions';

type Props = ComponentProps<typeof QuickActionsAndStats>;
const base: Props = {
  classCount: 3,
  studentCount: 96,
  attendanceToMark: 2,
  ungradedCount: 7,
  pendingAssessmentCount: 4,
  todaySlotsCount: 5,
};

const cardValue = (title: string) => screen.getByText(title).parentElement?.nextElementSibling?.textContent;

describe('QuickActionsAndStats', () => {
  beforeEach(() => nav.navigate.mockReset());

  it('shows each stat card with its count and caption', () => {
    render(<QuickActionsAndStats {...base} />);
    expect(cardValue('My Classes')).toBe('396 total students');
    expect(cardValue('Attendance to Mark')).toBe('2Sessions today');
    expect(cardValue('Ungraded Assessments')).toBe('74 pending');
    expect(cardValue("Today's Lessons")).toBe('5Classes scheduled');
  });

  it.each([
    ['Mark Attendance', '/teacher/attendance'],
    ['Enter Grades', '/teacher/grade-entry'],
    ['View My Classes', '/teacher/my-classes'],
    ['Send Message', '/communication?action=compose'],
  ])('quick action "%s" navigates to %s', (label, path) => {
    render(<QuickActionsAndStats {...base} />);
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(nav.navigate).toHaveBeenCalledWith(path);
  });

  it('shows "Loading…" for ungraded assessments while stats load', () => {
    render(<QuickActionsAndStats {...base} assessmentStatsLoading />);
    expect(cardValue('Ungraded Assessments')).toBe('Loading…4 pending');
  });

  it('shows Unavailable with a Retry that retries without navigating when stats fail', () => {
    const retry = vi.fn();
    render(<QuickActionsAndStats {...base} assessmentStatsError={new Error('x')} retryAssessmentStats={retry} />);
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(nav.navigate).not.toHaveBeenCalled();
  });
});
