import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

interface Subj { id: string; code: string; name: string; description?: string; category?: string; is_active: boolean }

const state = vi.hoisted(() => ({
  query: { data: undefined as Subj[] | undefined, isLoading: false, error: null as Error | null },
  remove: vi.fn(),
}));

vi.mock('@/hooks/useSubjectCatalog', () => ({
  useSubjects: () => state.query,
  useOptionGroups: () => ({ data: [] }),
  useDeleteSubject: () => ({ mutate: state.remove, isPending: false }),
}));

import SubjectCatalogManager from '@/pages/curriculum/SubjectCatalogManager';

const stat = (t: string) => screen.getAllByText(t)[0].parentElement?.nextElementSibling?.textContent;

describe('SubjectCatalogManager', () => {
  beforeEach(() => {
    state.query = { data: [], isLoading: false, error: null };
    state.remove.mockReset();
  });

  it('shows a progress indicator while subjects load', () => {
    state.query = { data: undefined, isLoading: true, error: null };
    render(<SubjectCatalogManager />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows the failure title when the subjects read fails', () => {
    state.query = { data: undefined, isLoading: false, error: new Error('down') };
    render(<SubjectCatalogManager />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Total Subjects')).toBeNull();
  });

  it('shows "No subjects" with zero totals for an empty catalogue', () => {
    render(<SubjectCatalogManager />);
    expect(screen.getByText('No subjects')).toBeInTheDocument();
    expect(stat('Total Subjects')).toBe('0');
  });

  it('counts active, core and elective subjects and lists each row', () => {
    state.query = {
      data: [
        { id: 's1', code: 'MAT', name: 'Mathematics', category: 'core', is_active: true },
        { id: 's2', code: 'MUS', name: 'Music', description: 'Choir and theory', category: 'elective', is_active: false },
        { id: 's3', code: 'ENG', name: 'English', category: 'core', is_active: true },
      ],
      isLoading: false,
      error: null,
    };
    render(<SubjectCatalogManager />);
    expect(stat('Total Subjects')).toBe('3');
    expect(stat('Active')).toBe('2');
    expect(stat('Core')).toBe('2');
    expect(stat('Electives')).toBe('1');
    const music = screen.getByRole('row', { name: /Music/ });
    expect(within(music).getByText('MUS')).toBeInTheDocument();
    expect(within(music).getByText('Choir and theory')).toBeInTheDocument();
    expect(within(music).getByText('No')).toBeInTheDocument();
  });

  it('deletes the clicked subject by id', () => {
    state.query = { data: [{ id: 's7', code: 'BIO', name: 'Biology', is_active: true }], isLoading: false, error: null };
    render(<SubjectCatalogManager />);
    fireEvent.click(within(screen.getByRole('row', { name: /Biology/ })).getByRole('button'));
    expect(state.remove).toHaveBeenCalledWith('s7');
  });
});
