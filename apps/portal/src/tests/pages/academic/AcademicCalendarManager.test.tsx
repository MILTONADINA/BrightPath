import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

interface YearFixture { id: string; name: string; start_date: string; end_date: string; is_current: boolean }
interface TermFixture extends YearFixture { academic_year_id: string }

const h = vi.hoisted(() => ({
  years: [] as YearFixture[],
  terms: [] as TermFixture[],
  yearsLoading: false,
  yearsError: null as Error | null,
  termsError: null as Error | null,
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: h.years, isLoading: h.yearsLoading, error: h.yearsError }),
  useTerms: () => ({ data: h.terms, isLoading: false, error: h.termsError }),
}));

import AcademicCalendarManager from '@/pages/academic/AcademicCalendarManager';

const cardText = (label: string) => screen.getAllByText(label)[0].parentElement?.parentElement?.textContent;

describe('AcademicCalendarManager', () => {
  beforeEach(() => {
    h.years = [];
    h.terms = [];
    h.yearsLoading = false;
    h.yearsError = null;
    h.termsError = null;
  });

  it('shows a progress indicator while years or terms load', () => {
    h.yearsLoading = true;
    render(<AcademicCalendarManager />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows "Failed to load" when the terms read fails, even if years loaded', () => {
    h.termsError = new Error('denied');
    render(<AcademicCalendarManager />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No academic years')).not.toBeInTheDocument();
  });

  it('shows "Not set" for current year/term and the empty state when nothing is configured', () => {
    render(<AcademicCalendarManager />);
    expect(cardText('Current Year')).toBe('Current YearNot set');
    expect(cardText('Current Term')).toBe('Current TermNot set');
    expect(screen.getByText('No academic years')).toBeInTheDocument();
  });

  it('names the current year and term and lists years, then terms on the Terms tab', () => {
    h.years = [{ id: 'y1', name: '2026', start_date: '2026-01-05', end_date: '2026-11-27', is_current: true }];
    h.terms = [{ id: 't1', name: 'Term 1', start_date: '2026-01-05', end_date: '2026-04-03', is_current: true, academic_year_id: 'y1' }];
    render(<AcademicCalendarManager />);
    expect(cardText('Current Year')).toBe('Current Year2026');
    expect(cardText('Current Term')).toBe('Current TermTerm 1');
    const yearRow = within(screen.getByRole('table')).getAllByRole('row')[1];
    expect(within(yearRow).getAllByRole('cell').map((c) => c.textContent)).toEqual(['2026', 'Jan 5, 2026', 'Nov 27, 2026', 'Current']);
    fireEvent.click(screen.getByRole('tab', { name: 'Terms' }));
    const termRow = within(screen.getByRole('table')).getAllByRole('row')[1];
    expect(within(termRow).getAllByRole('cell')[0]).toHaveTextContent('Term 1');
  });
});
