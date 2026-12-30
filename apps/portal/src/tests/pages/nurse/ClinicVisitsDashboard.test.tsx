import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

interface Visit { id: string; visit_date: string; student_id: string; complaint: string; treatment: string | null; status: string }

const state = vi.hoisted(() => ({
  query: { data: undefined as Visit[] | undefined, isLoading: false, error: null as Error | null },
}));

vi.mock('@/hooks/useClinicVisits', () => ({ useClinicVisits: () => state.query }));

import ClinicVisitsDashboard from '@/pages/nurse/ClinicVisitsDashboard';

const visit = (over: Partial<Visit>): Visit => ({
  id: 'v1', visit_date: '2026-03-04', student_id: 's1', complaint: 'Headache', treatment: 'Paracetamol', status: 'discharged', ...over,
});
const statValue = (title: string) => screen.getByText(title).parentElement?.nextElementSibling?.textContent;

describe('ClinicVisitsDashboard', () => {
  beforeEach(() => {
    state.query = { data: [], isLoading: false, error: null };
  });

  it('shows a progress indicator while visits load', () => {
    state.query = { data: undefined, isLoading: true, error: null };
    render(<ClinicVisitsDashboard />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Recent Visits')).toBeNull();
  });

  it('shows the failure title when the visits read fails', () => {
    state.query = { data: undefined, isLoading: false, error: new Error('down') };
    render(<ClinicVisitsDashboard />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Recent Visits')).toBeNull();
  });

  it('shows "No clinic visits" and zero counts when there are none', () => {
    render(<ClinicVisitsDashboard />);
    expect(screen.getByText('No clinic visits')).toBeInTheDocument();
    expect(statValue('Total Visits')).toBe('0');
  });

  it('counts visits by status and lists each visit row with date, reason and treatment', () => {
    state.query = {
      data: [
        visit({ id: 'v1', status: 'observation', complaint: 'Fever', treatment: null }),
        visit({ id: 'v2', status: 'discharged', complaint: 'Headache' }),
        visit({ id: 'v3', status: 'referred', complaint: 'Fracture', treatment: 'Splint' }),
        visit({ id: 'v4', status: 'discharged', complaint: 'Cough' }),
      ],
      isLoading: false,
      error: null,
    };
    render(<ClinicVisitsDashboard />);
    expect(statValue('Total Visits')).toBe('4');
    expect(statValue('In Observation')).toBe('1');
    expect(statValue('Discharged')).toBe('2');
    expect(statValue('Referred')).toBe('1');
    expect(screen.getByText('4 visits')).toBeInTheDocument();
    const fever = screen.getByRole('row', { name: /Fever/ });
    expect(within(fever).getByText('Mar 4, 2026')).toBeInTheDocument();
    expect(within(fever).getByText('-')).toBeInTheDocument();
    expect(within(fever).getByText('observation')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Fracture/ })).getByText('Splint')).toBeInTheDocument();
  });
});
