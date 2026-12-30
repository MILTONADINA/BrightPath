/**
 * FR-011 (BP-GRADE-WITHDRAW-001) — portal half: withdraw ONE published grade
 * with a reason and a notice, one stable intent, and show the resulting
 * WITHDRAWN current state; history is retained (no delete call exists).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  withdrawGradeVersion,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-publication';
import {
  WithdrawGradeDialog,
} from '@/components/grades/lifecycle-publication/WithdrawGradeDialog';
import { validateWithdrawal } from '@/components/grades/lifecycle-publication/WithdrawGradeDialog.helpers';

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
  api.delete.mockReset();
});

describe('FR-011 withdrawal client', () => {
  it('posts reason, notice and one intent (body + Idempotency-Key)', async () => {
    api.post.mockResolvedValue({ data: published({ version: 5, state: 'WITHDRAWN' }) });
    await withdrawGradeVersion(VERSION_ID, { intentId: 'w-1', reason: 'Wrong paper', notice: 'Re-sit' });
    expect(api.post).toHaveBeenCalledWith(
      `/academic-publication/grades/${VERSION_ID}/withdrawal`,
      { intent_id: 'w-1', reason: 'Wrong paper', notice: 'Re-sit' },
      { headers: { 'Idempotency-Key': 'w-1' } },
    );
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('requires both a reason and a notice', () => {
    expect(validateWithdrawal('', 'n').reason).toBeDefined();
    expect(validateWithdrawal('r', ' ').notice).toBeDefined();
    expect(validateWithdrawal('r', 'n')).toEqual({});
  });
});

describe('FR-011 withdrawal dialog', () => {
  it('does not send a withdrawal without a reason and notice', async () => {
    wrap(<WithdrawGradeDialog open version={published()} onClose={vi.fn()} onWithdrawn={vi.fn()} />);
    await userEvent.click(screen.getByTestId('withdraw-submit'));
    expect(screen.getByText(/a reason is required/i)).toBeInTheDocument();
    expect(screen.getByText(/withdrawal notice is required/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('withdraws and shows the WITHDRAWN current state with history retained', async () => {
    const onWithdrawn = vi.fn();
    api.post.mockResolvedValue({
      data: published({ id: '66666666-6666-4666-8666-666666666666', version: 5, state: 'WITHDRAWN', reason: 'Wrong paper' }),
    });
    wrap(<WithdrawGradeDialog open version={published()} onClose={vi.fn()} onWithdrawn={onWithdrawn} />);
    await userEvent.type(screen.getByLabelText(/reason for withdrawal/i), 'Wrong paper');
    await userEvent.type(screen.getByLabelText(/withdrawal notice/i), 'Re-sit next week');
    await userEvent.click(screen.getByTestId('withdraw-submit'));
    const state = await screen.findByTestId('withdrawn-state');
    expect(state).toHaveTextContent(/history retained/i);
    expect(screen.getByTestId('grade-state-WITHDRAWN')).toBeInTheDocument();
    expect(onWithdrawn).toHaveBeenCalledWith(expect.objectContaining({ state: 'WITHDRAWN' }));
    expect(screen.getByTestId('withdraw-submit')).toBeDisabled();
  });

  it('shows the server refusal when the grade is not the current publication', async () => {
    api.post.mockRejectedValue(
      Object.assign(new Error('x'), {
        isAxiosError: true,
        response: { status: 409, data: { error: { code: 'GRADE.VERSION.INVALID_TRANSITION', message: 'm' } } },
      }),
    );
    const onStale = vi.fn();
    wrap(
      <WithdrawGradeDialog open version={published()} onClose={vi.fn()} onWithdrawn={vi.fn()} onStale={onStale} />,
    );
    await userEvent.type(screen.getByLabelText(/reason for withdrawal/i), 'r');
    await userEvent.type(screen.getByLabelText(/withdrawal notice/i), 'n');
    await userEvent.click(screen.getByTestId('withdraw-submit'));
    expect(await screen.findByTestId('lifecycle-error-conflict')).toBeInTheDocument();
    expect(onStale).toHaveBeenCalled();
  });

  it('cannot withdraw a version that is not published', () => {
    wrap(
      <WithdrawGradeDialog open version={published({ state: 'APPROVED' })} onClose={vi.fn()} onWithdrawn={vi.fn()} />,
    );
    expect(screen.getByTestId('withdraw-not-published')).toBeInTheDocument();
    expect(screen.getByTestId('withdraw-submit')).toBeDisabled();
  });
});
