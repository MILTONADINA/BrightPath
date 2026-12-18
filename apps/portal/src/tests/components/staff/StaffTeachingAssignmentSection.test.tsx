/**
 * Tests for StaffTeachingAssignmentSection component
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';
import { StaffTeachingAssignmentSection } from '@/components/staff/StaffTeachingAssignmentSection';

// Mock sub-components
vi.mock('@/components/ui/input', () => ({
  Input: React.forwardRef(({ placeholder, value, onChange, ...props }: React.InputHTMLAttributes<HTMLInputElement>, ref: React.Ref<HTMLInputElement>) =>
    React.createElement('input', { ref, placeholder, value, onChange, ...props })
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: { children: React.ReactNode }) =>
    React.createElement('label', props, children),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: { children: React.ReactNode }) =>
    React.createElement('span', { 'data-testid': 'badge', ...props }, children),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'scroll-area' }, children),
}));

function renderWithTheme(ui: React.ReactElement) {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      {ui}
    </MuiThemeProvider>
  );
}

const mockCourses = [
  { id: 'c1', name: 'Mathematics', code: 'MATH', programs: { name: 'Science' }, departments: { name: 'STEM' } },
  { id: 'c2', name: 'English', code: 'ENG', programs: { name: 'Arts' }, departments: { name: 'Languages' } },
  { id: 'c3', name: 'Physics', code: 'PHY', programs: { name: 'Science' }, departments: { name: 'STEM' } },
];

const mockClasses = [
  { id: 'cl1', name: 'Class 1A', programs: { name: 'Primary' } },
  { id: 'cl2', name: 'Class 2B', programs: { name: 'Secondary' } },
];

describe('StaffTeachingAssignmentSection', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders section heading', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    expect(screen.getByText('Teaching Assignment (Optional)')).toBeInTheDocument();
  });

  it('renders course search input', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    expect(screen.getByPlaceholderText('Search subjects...')).toBeInTheDocument();
  });

  it('renders class search input', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    expect(screen.getByPlaceholderText('Search classes...')).toBeInTheDocument();
  });

  it('shows course search results when typing', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('Search subjects...'), { target: { value: 'Math' } });
    expect(screen.getByText('Mathematics')).toBeInTheDocument();
  });

  it('filters courses by search term', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('Search subjects...'), { target: { value: 'Eng' } });
    expect(screen.getByText('English')).toBeInTheDocument();
    expect(screen.queryByText('Mathematics')).not.toBeInTheDocument();
  });

  it('selects a course on click', () => {
    const setSelectedCourses = vi.fn();
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={setSelectedCourses}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('Search subjects...'), { target: { value: 'Math' } });
    fireEvent.click(screen.getByText('Mathematics'));
    expect(setSelectedCourses).toHaveBeenCalledTimes(1);
    const update = setSelectedCourses.mock.calls[0][0] as (prev: string[]) => string[];
    expect(update([])).toEqual([mockCourses.find((c) => c.name === 'Mathematics')!.id]);
  });

  it('does not add duplicate courses', () => {
    const setSelectedCourses = vi.fn();
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={['c1']}
        setSelectedCourses={setSelectedCourses}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('Search subjects...'), { target: { value: 'Math' } });
    fireEvent.click(screen.getByText('Mathematics'));
    // c1 is already selected: the click must not queue another state update.
    expect(setSelectedCourses).not.toHaveBeenCalled();
  });

  it('displays selected courses as badges', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={['c1']}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    expect(screen.getByText(/Mathematics/)).toBeInTheDocument();
    expect(screen.getByText(/MATH/)).toBeInTheDocument();
  });

  it('removes selected course when close icon clicked', () => {
    const setSelectedCourses = vi.fn();
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={['c1']}
        setSelectedCourses={setSelectedCourses}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    // Find the CloseIcon SVG inside the badge
    const badge = screen.getAllByTestId('badge')[0];
    const closeIcon = badge.querySelector('svg');
    expect(closeIcon).not.toBeNull();
    fireEvent.click(closeIcon!);
    expect(setSelectedCourses).toHaveBeenCalledTimes(1);
    const update = setSelectedCourses.mock.calls[0][0] as (prev: string[]) => string[];
    expect(update(['c1', 'c2'])).toEqual(['c2']);
  });

  it('shows class search results when typing', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('Search classes...'), { target: { value: 'Class' } });
    expect(screen.getByText('Class 1A')).toBeInTheDocument();
    expect(screen.getByText('Class 2B')).toBeInTheDocument();
  });

  it('selects a class on click', () => {
    const setSelectedClasses = vi.fn();
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={setSelectedClasses}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('Search classes...'), { target: { value: '1A' } });
    fireEvent.click(screen.getByText('Class 1A'));
    expect(setSelectedClasses).toHaveBeenCalled();
  });

  it('displays selected classes as badges', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={['cl1']}
        setSelectedClasses={vi.fn()}
      />
    );
    expect(screen.getByText('Class 1A')).toBeInTheDocument();
  });

  it('handles undefined availableCourses', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={undefined}
        availableClasses={undefined}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    expect(screen.getByPlaceholderText('Search subjects...')).toBeInTheDocument();
  });

  it('searches courses by code', () => {
    renderWithTheme(
      <StaffTeachingAssignmentSection
        availableCourses={mockCourses}
        availableClasses={mockClasses}
        selectedCourses={[]}
        setSelectedCourses={vi.fn()}
        selectedClasses={[]}
        setSelectedClasses={vi.fn()}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('Search subjects...'), { target: { value: 'PHY' } });
    expect(screen.getByText('Physics')).toBeInTheDocument();
    expect(screen.queryByText('Mathematics')).not.toBeInTheDocument();
  });
});
