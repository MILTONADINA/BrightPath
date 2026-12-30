import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/academic/AcademicYearsTab', () => ({ AcademicYearsTab: () => <div data-testid="academicyearstab" /> }));
vi.mock('@/components/academic/TermsTab', () => ({ TermsTab: () => <div data-testid="termstab" /> }));
vi.mock('@/components/academic/ProgramsTab', () => ({ ProgramsTab: () => <div data-testid="programstab" /> }));
vi.mock('@/components/academic/ClassSectionsTab', () => ({ ClassSectionsTab: () => <div data-testid="classsectionstab" /> }));
vi.mock('@/components/academic/CoursesTab', () => ({ CoursesTab: () => <div data-testid="coursestab" /> }));
vi.mock('@/components/academic/SubjectsTab', () => ({ SubjectsTab: () => <div data-testid="subjectstab" /> }));

import AcademicStructure from '@/pages/admin/AcademicStructure';

describe('AcademicStructure', () => {
  it('offers six structure tabs and opens on Academic Years', () => {
    render(<AcademicStructure />);
    expect(screen.getByText('Academic Structure')).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(6);
    expect(screen.getByRole('tab', { name: /Academic Years/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('academicyearstab')).toBeInTheDocument();
    expect(screen.queryByTestId('termstab')).not.toBeInTheDocument();
  });

  it('switches the visible panel when another tab is chosen', () => {
    render(<AcademicStructure />);
    fireEvent.click(screen.getByRole('tab', { name: /Subjects/ }));
    expect(screen.getByRole('tab', { name: /Subjects/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('subjectstab')).toBeInTheDocument();
    expect(screen.queryByTestId('academicyearstab')).not.toBeInTheDocument();
  });
});
