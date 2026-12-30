import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

interface LevelFixture { id: string; name: string; code: string; level: number; education_level?: string }

const h = vi.hoisted(() => ({
  gradeLevels: [] as LevelFixture[],
  isLoading: false,
  error: null as Error | null,
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useGradeLevels', () => ({
  useGradeLevels: () => ({ gradeLevels: h.gradeLevels, isLoading: h.isLoading, error: h.error }),
}));

import GradeLevelsManager from '@/pages/academic/GradeLevelsManager';

describe('GradeLevelsManager', () => {
  beforeEach(() => {
    h.gradeLevels = [];
    h.isLoading = false;
    h.error = null;
  });

  it('shows a progress indicator while grade levels load', () => {
    h.isLoading = true;
    render(<GradeLevelsManager />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Grade Levels Manager')).not.toBeInTheDocument();
  });

  it('shows the "Failed to load" error state when the hook reports an error', () => {
    h.error = new Error('boom');
    render(<GradeLevelsManager />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the empty state and zero counts when there are no grade levels', () => {
    render(<GradeLevelsManager />);
    expect(screen.getByText('Grade Levels Manager')).toBeInTheDocument();
    expect(screen.getByText('No grade levels')).toBeInTheDocument();
    expect(screen.getByText('0 levels')).toBeInTheDocument();
  });

  it('says "Not stated" for a level written from a level structure (BM-085)', () => {
    h.gradeLevels = [{ id: 'd', name: 'Grade 3', code: 'G3', level: 3 }];
    render(<GradeLevelsManager />);
    const row = within(screen.getByRole('table')).getAllByRole('row')[1];
    expect(within(row).getByText('Not stated')).toBeInTheDocument();
  });

  it('lists grade levels sorted by level with education-type counts', () => {
    h.gradeLevels = [
      { id: 'b', name: 'Form 1', code: 'F1', level: 7, education_level: 'secondary' },
      { id: 'a', name: 'Grade 1', code: 'G1', level: 1, education_level: 'primary' },
      { id: 'c', name: 'Grade 2', code: 'G2', level: 2, education_level: 'primary' },
    ];
    render(<GradeLevelsManager />);
    expect(screen.getByText('3 levels')).toBeInTheDocument();
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual(['Grade 1', 'Grade 2', 'Form 1']);
    expect(screen.getByText('Primary').parentElement?.parentElement?.textContent).toBe('Primary2');
    expect(screen.getByText('Secondary').parentElement?.parentElement?.textContent).toBe('Secondary1');
  });
});
