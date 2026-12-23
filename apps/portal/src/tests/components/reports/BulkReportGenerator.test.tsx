import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

interface Row { id: string; name: string }
interface QueryState { data: Row[] | undefined; isLoading: boolean; isSuccess: boolean; error: Error | null; refetch: () => void }

const state = vi.hoisted(() => ({
  classes: undefined as unknown,
  terms: undefined as unknown,
  generate: vi.fn(),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => state.classes,
  useTerms: () => state.terms,
}));

vi.mock('@/hooks/usePDFGeneration', () => ({
  usePDFGeneration: () => ({ generateBulkReportCards: state.generate }),
}));

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { BulkReportGenerator } from '@/components/reports/BulkReportGenerator';

const q = (over: Partial<QueryState>): QueryState => ({
  data: undefined, isLoading: false, isSuccess: false, error: null, refetch: vi.fn(), ...over,
});

describe('BulkReportGenerator', () => {
  beforeEach(() => {
    state.generate.mockReset();
    state.generate.mockResolvedValue(undefined);
    state.classes = q({ data: [{ id: 'c1', name: 'Grade 4 East' }], isSuccess: true });
    state.terms = q({ data: [{ id: 't1', name: 'Term 1' }], isSuccess: true });
  });

  it('shows the selector loading status while classes or terms load', () => {
    state.classes = q({ isLoading: true });
    render(<BulkReportGenerator />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading bulk report selectors…');
  });

  it('shows the class-section outage and keeps generation disabled when classes fail', () => {
    state.classes = q({ error: new Error('down') });
    render(<BulkReportGenerator />);
    expect(screen.getByText('Class sections unavailable')).toBeInTheDocument();
    expect(screen.getByText('Classes could not be loaded for bulk reports.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generate All Report Cards/ })).toBeDisabled();
  });

  it('shows the verified-empty message when no class sections exist', () => {
    state.classes = q({ data: [], isSuccess: true });
    render(<BulkReportGenerator />);
    expect(screen.getByRole('status')).toHaveTextContent('No class sections are available for bulk reports.');
  });

  it('keeps generation disabled until both a class and a term are chosen', () => {
    render(<BulkReportGenerator />);
    expect(screen.getByText('Bulk Report Card Generator')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generate All Report Cards/ })).toBeDisabled();
    expect(state.generate).not.toHaveBeenCalled();
  });

  it('generates for the chosen class and term with the selected sections', async () => {
    render(<BulkReportGenerator />);
    const [classSelect, termSelect] = screen.getAllByRole('combobox');
    fireEvent.mouseDown(classSelect);
    fireEvent.click(await screen.findByRole('option', { name: 'Grade 4 East' }));
    fireEvent.mouseDown(termSelect);
    fireEvent.click(await screen.findByRole('option', { name: 'Term 1' }));
    fireEvent.click(screen.getByLabelText('Attendance Records'));
    const button = screen.getByRole('button', { name: /Generate All Report Cards/ });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() =>
      expect(state.generate).toHaveBeenCalledWith('c1', 't1', { grades: true, attendance: false, comments: true }),
    );
  });
});
