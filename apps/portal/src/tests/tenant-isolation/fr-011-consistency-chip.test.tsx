import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ConsistencyChip } from '@/components/tenant-isolation/ConsistencyChip';
import { consistencyChipText } from '@/components/tenant-isolation/ConsistencyChip.helpers';
import { CohortTotal } from '@/components/tenant-isolation/CohortTotal';
import type { ReportConsistency } from '@/lib/api/tenant-isolation-reports';

/**
 * FR-011 (BP-REPORT-VIEW-001): every state is labelled with text plus icon and
 * none masquerades as a complete exact cohort; totals name cohort, currency
 * and as-of and are never summed across currencies.
 */
const report = (label: ReportConsistency['label'], labels: ReportConsistency['label'][] = [label]): ReportConsistency => ({
  label,
  labels,
  complete_exact_cohort: false,
  as_of: '2026-10-09T10:00:00Z',
  statement: `server statement for ${label}`,
});

describe('FR-011 consistency chip and cohort totals', () => {
  it('FR-011: LIVE_KEYSET reads "Live view"', () => {
    expect(consistencyChipText({ kind: 'page', consistency: 'LIVE_KEYSET' })).toBe('Live view');
  });

  it('FR-011: SNAPSHOT names its as-of', () => {
    expect(consistencyChipText({ kind: 'page', consistency: 'SNAPSHOT', asOf: '2026-10-09T10:00:00' })).toBe('Snapshot of 2026-10-09 10:00');
  });

  it('FR-011: capped and estimate are "not complete"', () => {
    expect(consistencyChipText({ kind: 'report', consistency: report('CAPPED', ['CAPPED', 'LIVE']) })).toBe('First 100 of an estimated cohort - not complete');
    expect(consistencyChipText({ kind: 'report', consistency: report('ESTIMATE') })).toBe('First 100 of an estimated cohort - not complete');
  });

  it('FR-011: the chip follows the server label and shows its statement for unworded states', () => {
    expect(consistencyChipText({ kind: 'report', consistency: report('SCOPE_CHANGED', ['SCOPE_CHANGED', 'LIVE']) })).toBe('server statement for SCOPE_CHANGED');
    expect(consistencyChipText({ kind: 'report', consistency: report('TIMED_OUT') })).toBe('server statement for TIMED_OUT');
    expect(consistencyChipText({ kind: 'report', consistency: report('SOURCE_CHANGED') })).toBe('server statement for SOURCE_CHANGED');
  });

  it('FR-011: empty is labelled "No authorized records", never a zero total', () => {
    expect(consistencyChipText({ kind: 'report', consistency: report('EMPTY') })).toBe('No authorized records');
  });

  it('FR-011: the chip renders text and an icon', () => {
    render(<ConsistencyChip kind="page" consistency="LIVE_KEYSET" />);
    const chip = screen.getByTestId('consistency-chip');
    expect(chip).toHaveTextContent('Live view');
    expect(chip.querySelector('svg')).not.toBeNull();
  });

  it('FR-011: totals are listed per currency exactly as sent, with cohort and as-of', () => {
    render(
      <CohortTotal
        cohort="Authorized fees records in 2 school(s)"
        asOf="2026-10-09T10:00:00"
        totals={[
          { currency: 'KES', amount: '500000.00', row_count: 3 },
          { currency: 'NGN', amount: '500000.00', row_count: 2 },
        ]}
      />,
    );
    expect(screen.getByTestId('cohort-total-KES')).toHaveTextContent('KES 500000.00 across 3 record(s)');
    expect(screen.getByTestId('cohort-total-NGN')).toHaveTextContent('NGN 500000.00 across 2 record(s)');
    expect(screen.getByTestId('cohort-total')).not.toHaveTextContent('1000000');
    expect(screen.getByTestId('cohort-total')).toHaveTextContent('Authorized fees records in 2 school(s)');
  });

  it('FR-011: a live page without server totals states that no total is shown', () => {
    render(<CohortTotal cohort="Authorized records" asOf="2026-10-09T10:00:00Z" totals={null} />);
    expect(screen.getByTestId('cohort-total')).toHaveTextContent('No totals');
  });
});
