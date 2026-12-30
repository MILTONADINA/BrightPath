/**
 * FR-010 (BP-GRADE-CORRECT-001) — portal half: a correction is ONE reasoned,
 * appended, linked version. The prior published value is shown read-only as
 * history, a reason is mandatory, and a stale/concurrent correction is shown
 * as a refusal (both versions kept server-side) rather than overwriting.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  correctGradeVersion,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-publication';
import {
  CorrectGradeDialog,
} from '@/components/grades/lifecycle-publication/CorrectGradeDialog';
import { validateCorrection } from '@/components/grades/lifecycle-publication/CorrectGradeDialog.helpers';

const VERSION_ID = '11111111-1111-4111-8111-111111111111';

function published(overrides: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: VERSION_ID,
    assessment_id: '22222222-2222-4222-8222-222222222222',
    learner_id: '33333333-3333-4333-8333-333333333333',
    version: 4,
    state: 'PUBLISHED',
    source: 'REVIEW',
    value: '40',
    value_status: 'ENTERED',
    max_value: '50',
    base_version: 3,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: 'actor',
    acted_at: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  api.post.mockReset();
});

describe('FR-010 correction client', () => {
  it('sends value, reason and one intent in body and Idempotency-Key header', async () => {
    api.post.mockResolvedValue({ data: published({ version: 5, state: 'SUBMITTED' }) });
    await correctGradeVersion(VERSION_ID, { intentId: 'i-1', value: '45', reason: 'Marking slip' });
    expect(api.post).toHaveBeenCalledWith(
      `/academic-publication/grades/${VERSION_ID}/corrections`,
      { intent_id: 'i-1', value: '45', reason: 'Marking slip' },
      { headers: { 'Idempotency-Key': 'i-1' } },
    );
  });
});

describe('FR-010 correction validation (UX duplicate of server rules)', () => {
  it('requires a reason and a plain decimal within the maximum', () => {
    expect(validateCorrection('45', '', '50').reason).toBeDefined();
    expect(validateCorrection('', 'r', '50').value).toBeDefined();
    expect(validateCorrection('4,5', 'r', '50').value).toBeDefined();
    expect(validateCorrection('51', 'r', '50').value).toBeDefined();
    expect(validateCorrection('45.5', 'r', '50')).toEqual({});
  });
});

describe('FR-010 correction dialog', () => {
  it('shows the prior published value read-only as history', () => {
    wrap(<CorrectGradeDialog open version={published()} onClose={vi.fn()} onCorrected={vi.fn()} />);
    const prior = screen.getByLabelText(/prior published value/i) as HTMLInputElement;
    expect(prior.value).toBe('40 / 50');
    expect(prior).toHaveAttribute('readonly');
  });

  it('refuses to send a correction without a reason', async () => {
    wrap(<CorrectGradeDialog open version={published()} onClose={vi.fn()} onCorrected={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/corrected value/i), '45');
    await userEvent.click(screen.getByTestId('correction-submit'));
    expect(screen.getByText(/a reason is required/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('appends the correction and reports the new linked version', async () => {
    const onCorrected = vi.fn();
    api.post.mockResolvedValue({
      data: published({
        id: '55555555-5555-4555-8555-555555555555',
        version: 5,
        state: 'SUBMITTED',
        source: 'CORRECTION',
        value: '45',
        correction_of_version_id: VERSION_ID,
        reason: 'Marking slip',
      }),
    });
    wrap(<CorrectGradeDialog open version={published()} onClose={vi.fn()} onCorrected={onCorrected} />);
    await userEvent.type(screen.getByLabelText(/corrected value/i), '45');
    await userEvent.type(screen.getByLabelText(/reason for correction/i), 'Marking slip');
    await userEvent.click(screen.getByTestId('correction-submit'));
    expect(await screen.findByTestId('correction-appended')).toHaveTextContent(/version 5/);
    expect(onCorrected).toHaveBeenCalledWith(
      expect.objectContaining({ correction_of_version_id: VERSION_ID }),
    );
  });

  it('shows a stale/concurrent refusal and asks the caller to reload', async () => {
    const onStale = vi.fn();
    api.post.mockRejectedValue(
      Object.assign(new Error('stale'), {
        isAxiosError: true,
        response: {
          status: 409,
          data: { error: { code: 'GRADE.VERSION.STALE_BASE', message: 'm', details: { current_version: 5 } } },
        },
      }),
    );
    wrap(
      <CorrectGradeDialog
        open
        version={published()}
        onClose={vi.fn()}
        onCorrected={vi.fn()}
        onStale={onStale}
      />,
    );
    await userEvent.type(screen.getByLabelText(/corrected value/i), '45');
    await userEvent.type(screen.getByLabelText(/reason for correction/i), 'Marking slip');
    await userEvent.click(screen.getByTestId('correction-submit'));
    expect(await screen.findByTestId('lifecycle-error-stale')).toBeInTheDocument();
    await waitFor(() => expect(onStale).toHaveBeenCalled());
  });

  it('does not offer a correction of a version that is not the current published one', () => {
    wrap(
      <CorrectGradeDialog
        open
        version={published({ state: 'WITHDRAWN' })}
        onClose={vi.fn()}
        onCorrected={vi.fn()}
      />,
    );
    expect(screen.getByTestId('correct-not-published')).toBeInTheDocument();
    expect(screen.getByTestId('correction-submit')).toBeDisabled();
  });
});
