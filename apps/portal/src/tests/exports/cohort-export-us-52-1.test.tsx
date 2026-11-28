/**
 * US-52.1 (BP-BLUEPRINT-0395-AC-001, FR-002): counts and totals are honestly labelled.
 * A page count is never shown as a cohort total; "Showing a-b of N" needs a SNAPSHOT
 * with an authoritative cohort_total and as_of; money is per currency, never summed.
 * Written, not run (owner order 2026-11-10).
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  CohortTotalFooter,
  LIVE_LIST_COPY,
} from '@/components/exports/CohortTotalFooter';
import { isAuthoritativeCohortTotal } from '@/components/exports/CohortTotalFooter.helpers';
import type { CohortTotalsEnvelope } from '@/lib/cohort-exports/types';

const live: CohortTotalsEnvelope = {
  page_count: 50,
  completeness: 'LIVE',
  cohort_total: null,
  as_of: null,
  scope_digest: 'a'.repeat(64),
  next_cursor: 'c1',
};

const snapshot: CohortTotalsEnvelope = {
  page_count: 50,
  completeness: 'SNAPSHOT',
  cohort_total: 1200,
  as_of: '2026-11-10T09:30:00.000Z',
  scope_digest: 'b'.repeat(64),
  next_cursor: 'c2',
};

describe('US-52.1 CohortTotalFooter', () => {
  it('labels a live page as a page total and warns totals may change', () => {
    render(<CohortTotalFooter envelope={live} />);
    expect(screen.getByTestId('cohort-page-total')).toHaveTextContent('Page total: 50 rows on this page');
    expect(screen.getByTestId('cohort-live-note')).toHaveTextContent(LIVE_LIST_COPY);
    expect(screen.queryByTestId('cohort-total-range')).toBeNull();
    expect(screen.queryByText(/of 50/)).toBeNull();
  });

  it('shows "Showing a-b of N (as of ...)" and scope only for an authoritative snapshot', () => {
    render(<CohortTotalFooter envelope={snapshot} rangeStart={51} scopeLabel="Main campus" />);
    const range = screen.getByTestId('cohort-total-range');
    expect(range).toHaveTextContent(/Showing 51-100 of 1,200 \(as of /);
    expect(screen.getByText('Scope: Main campus')).toBeInTheDocument();
    expect(screen.queryByTestId('cohort-page-total')).toBeNull();
    expect(screen.queryByTestId('cohort-live-note')).toBeNull();
  });

  it('never treats a snapshot without as_of or without cohort_total as authoritative', () => {
    expect(isAuthoritativeCohortTotal({ ...snapshot, as_of: null })).toBe(false);
    expect(isAuthoritativeCohortTotal({ ...snapshot, cohort_total: null })).toBe(false);
    expect(isAuthoritativeCohortTotal(live)).toBe(false);
    render(<CohortTotalFooter envelope={{ ...snapshot, as_of: null }} />);
    expect(screen.getByTestId('cohort-page-total')).toBeInTheDocument();
    expect(screen.queryByText(/of 1,200/)).toBeNull();
  });

  it('shows one money line per currency and never sums across currencies', () => {
    render(
      <CohortTotalFooter
        envelope={{
          ...live,
          page_amounts: [
            { label: 'PAGE_AMOUNT', currency: 'KES', amount: '1000.50' },
            { label: 'PAGE_AMOUNT', currency: 'UGX', amount: '2000' },
          ],
        }}
      />,
    );
    const lines = screen.getAllByTestId('cohort-page-amount');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveTextContent('Page total (KES): KES 1,000.50');
    expect(lines[1]).toHaveTextContent('Page total (UGX): UGX 2,000.00');
    expect(screen.queryByText(/3,000/)).toBeNull();
  });

  it('hides cohort amounts unless the total is an authoritative snapshot', () => {
    const cohortAmounts = [{ label: 'COHORT_TOTAL' as const, currency: 'KES', amount: '99' }];
    const { rerender } = render(
      <CohortTotalFooter envelope={{ ...live, cohort_amounts: cohortAmounts }} />,
    );
    expect(screen.queryByTestId('cohort-total-amount')).toBeNull();
    rerender(<CohortTotalFooter envelope={{ ...snapshot, cohort_amounts: cohortAmounts }} />);
    expect(screen.getByTestId('cohort-total-amount')).toHaveTextContent(/Cohort total \(KES\) as of .*: KES 99\.00/);
  });

  it('announces the footer politely for assistive technology', () => {
    render(<CohortTotalFooter envelope={live} />);
    const footer = screen.getByTestId('cohort-total-footer');
    expect(footer).toHaveAttribute('role', 'status');
    expect(footer).toHaveAttribute('aria-live', 'polite');
  });
});
