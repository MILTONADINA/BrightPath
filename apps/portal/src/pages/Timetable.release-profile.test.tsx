import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { timetableAuthoringTabsEnabled } from './timetable-release-profile';

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock('@/components/timetable/ClassTimetableTab', () => ({
  ClassTimetableTab: () => <div>class-tab-mounted</div>,
}));
vi.mock('@/components/timetable/TeacherTimetableTab', () => ({
  TeacherTimetableTab: () => <div>teacher-tab-mounted</div>,
}));
vi.mock('@/components/timetable/ManageSlotsTab', () => ({
  ManageSlotsTab: () => <div>slots-tab-mounted</div>,
}));
vi.mock('@/components/timetable-draft/TimetableDraftTab', () => ({
  TimetableDraftTab: () => <div>draft-tab-mounted</div>,
}));
vi.mock('@/components/timetable-publication/TimetablePublicationTab', () => ({
  default: () => <div>publication-tab-mounted</div>,
}));

import Timetable from './Timetable';

describe('feature 89 timetable release profile', () => {
  it('PROFILE-R1 keeps authoring tabs unmounted', () => {
    expect(timetableAuthoringTabsEnabled()).toBe(false);
    expect(timetableAuthoringTabsEnabled(true)).toBe(true);
    render(<Timetable />);
    expect(screen.getByRole('status').textContent).toMatch(/not available in this release/i);
    expect(screen.queryByText('class-tab-mounted')).toBeNull();
    expect(screen.queryByText('draft-tab-mounted')).toBeNull();
    expect(screen.queryByText('publication-tab-mounted')).toBeNull();
  });
});
