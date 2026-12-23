/**
 * Feature 52 FR-020: the bulk generator offers no export. It reads no selector,
 * shows no form and calls no generation.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

const state = vi.hoisted(() => ({
  useClassSections: vi.fn(),
  useTerms: vi.fn(),
  generate: vi.fn(),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: state.useClassSections,
  useTerms: state.useTerms,
}));

vi.mock('@/hooks/usePDFGeneration', () => ({
  usePDFGeneration: () => ({ generateBulkReportCards: state.generate }),
}));

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { BulkReportGenerator } from '@/components/reports/BulkReportGenerator';

describe('BulkReportGenerator', () => {
  beforeEach(() => vi.clearAllMocks());

  it('says bulk report card export is not available', () => {
    render(<BulkReportGenerator />);
    expect(screen.getByText('Bulk Report Card Generator')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Bulk report card export is not available here.');
  });

  it('reads no class or term selector, so shows no loading or outage state', () => {
    render(<BulkReportGenerator />);
    expect(state.useClassSections).not.toHaveBeenCalled();
    expect(state.useTerms).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('Class sections unavailable')).toBeNull();
  });

  it('claims no verified-empty class list', () => {
    render(<BulkReportGenerator />);
    expect(screen.queryByText('No class sections are available for bulk reports.')).toBeNull();
  });

  it('offers no class, term or section choice and no generate action', () => {
    render(<BulkReportGenerator />);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /Generate All Report Cards/ })).toBeNull();
    expect(state.generate).not.toHaveBeenCalled();
  });
});
