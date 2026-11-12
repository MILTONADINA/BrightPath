/**
 * US-90.8 / FR-014 (BP-BLUEPRINT-0586-AC-001): scope and authenticity are independent
 * labels; pending, appealed and deliberately omitted results are labelled; an unofficial
 * view never shows a seal and a seal never implies finality.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';

vi.mock('@/hooks/useReportCards', () => ({
  useGenerateReportCard: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }),
  useGenerateBulkReportCards: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }),
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import ReportCardGenerator, { ReportCardPreviewLabels } from './ReportCardGenerator';
import type { TranscriptLabelView } from '@/pages/tertiary/transcripts/transcript-labels';

const ISSUED = { issuer_id: 'registry-office', key_version: 3, issued_at: '2026-02-03T08:00:00.000Z' };

function view(overrides: Partial<TranscriptLabelView>): TranscriptLabelView {
  return {
    scope: 'interim',
    authenticity: 'unofficial',
    as_of: '2026-06-30T12:00:00.000Z',
    pending_results: ['MAT101'],
    appealed_results: ['PHY201'],
    omitted_results: ['ART110'],
    issuance: null,
    markers_reported: true,
    ...overrides,
  };
}

function renderView(v: TranscriptLabelView) {
  const { container, unmount } = render(<ReportCardPreviewLabels view={v} />);
  return { region: within(container), unmount };
}

describe('ReportCardGenerator labels', () => {
  it('BP-BLUEPRINT-0586-AC-001 labels completeness and authenticity independently with pending appealed and omitted results', () => {
    const combos: Array<[TranscriptLabelView['scope'], TranscriptLabelView['authenticity']]> = [
      ['interim', 'unofficial'],
      ['interim', 'official'],
      ['final', 'unofficial'],
      ['final', 'official'],
    ];
    for (const [scope, authenticity] of combos) {
      const issuance = authenticity === 'official' ? ISSUED : null;
      const { region, unmount } = renderView(view({ scope, authenticity, issuance }));
      expect(region.getByTestId('transcript-scope-chip')).toHaveTextContent(scope === 'final' ? 'Final' : 'Interim');
      expect(region.getByTestId('transcript-authenticity-chip')).toHaveTextContent(
        authenticity === 'official' ? 'Official' : 'Unofficial',
      );
      expect(region.getByTestId('transcript-pending')).toHaveTextContent('MAT101');
      expect(region.getByTestId('transcript-appealed')).toHaveTextContent('PHY201');
      expect(region.getByTestId('transcript-omitted')).toHaveTextContent('ART110');
      if (authenticity === 'official') {
        expect(region.getByTestId('transcript-issuer-seal')).toHaveTextContent('key v3');
      } else {
        expect(region.queryByTestId('transcript-issuer-seal')).toBeNull();
      }
      if (scope === 'interim') expect(region.getByTestId('transcript-as-of')).toHaveTextContent('As of');
      unmount();
    }
  });

  it('US-90.8 an unofficial final transcript carries no seal even when an issuance is attached', () => {
    const { region } = renderView(view({ scope: 'final', authenticity: 'unofficial', issuance: ISSUED }));
    expect(region.queryByTestId('transcript-issuer-seal')).toBeNull();
    expect(region.getByRole('status')).toHaveTextContent(/^Unofficial - final\./);
  });

  it('US-90.8 an official interim transcript states its as-of boundary and pending and appealed results', () => {
    const { region } = renderView(view({ authenticity: 'official', issuance: ISSUED }));
    const banner = region.getByRole('status');
    expect(banner).toHaveTextContent('Official - interim as of 30 Jun 2026');
    expect(banner).toHaveTextContent('1 result pending');
    expect(banner).toHaveTextContent('1 result under appeal');
    expect(banner).toHaveTextContent('1 result deliberately omitted');
  });

  it('US-90.8 a generated report card is labelled unofficial interim with no seal and no invented markers', () => {
    render(<ReportCardGenerator />);
    const labels = screen.getByTestId('report-card-preview-labels');
    expect(within(labels).getByTestId('transcript-authenticity-chip')).toHaveTextContent('Unofficial');
    expect(within(labels).getByTestId('transcript-scope-chip')).toHaveTextContent('Interim');
    expect(within(labels).queryByTestId('transcript-issuer-seal')).toBeNull();
    expect(within(labels).getByRole('status')).toHaveTextContent(
      'Pending, appealed and omitted results are not reported by this source.',
    );
  });
});
