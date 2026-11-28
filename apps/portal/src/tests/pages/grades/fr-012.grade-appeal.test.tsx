/**
 * FR-012 (BP-GRADE-APPEAL-001) — portal half: file and decide one appeal under
 * the school's signed procedure. Deadline and evidence refusals (422) and a
 * conflicted reviewer (403) are shown explicitly; a decision always carries a
 * reason and next-review-path notice; CORRECT needs a value and appends a
 * linked correction (the grade is never rewritten). The stage is absent by
 * default.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  fileGradeAppeal,
  resolveGradeAppeal,
} from '@/lib/api/academic-publication/grade-appeals';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-publication';
import { FileAppealForm } from '@/components/grades/lifecycle-publication/FileAppealForm';
import {
  ResolveAppealForm,
} from '@/components/grades/lifecycle-publication/ResolveAppealForm';
import { OUTCOME_LABEL, validateResolution } from '@/components/grades/lifecycle-publication/ResolveAppealForm.helpers';
import {
  CURRENT_APPEAL_STAGE_SIGNAL,
  isAppealStageEnabled,
} from '@/components/grades/lifecycle-publication/appeal-stage';

const VERSION_ID = '11111111-1111-4111-8111-111111111111';
const APPEAL_ID = '77777777-7777-4777-8777-777777777777';

const published: GradeVersionView = {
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
};

function refusal(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    isAxiosError: true,
    response: { status, data: { error: { code, message: code, details } } },
  });
}

const render0 = (ui: ReactElement) => render(ui);

beforeEach(() => {
  api.post.mockReset();
});

describe('FR-012 appeal stage is deny-by-default', () => {
  it('is absent without an explicit server signal', () => {
    expect(isAppealStageEnabled(null)).toBe(false);
    expect(isAppealStageEnabled(undefined)).toBe(false);
    expect(isAppealStageEnabled({ appeal_enabled: false })).toBe(false);
    expect(isAppealStageEnabled({ appeal_enabled: true })).toBe(true);
    expect(isAppealStageEnabled(CURRENT_APPEAL_STAGE_SIGNAL)).toBe(false);
  });
});

describe('FR-012 appeal client', () => {
  it('files with grounds, distinct evidence refs and one intent', async () => {
    api.post.mockResolvedValue({ data: { id: APPEAL_ID } });
    await fileGradeAppeal(VERSION_ID, {
      intentId: 'a-1',
      grounds: 'Script page 3 unmarked',
      evidenceRefs: [' doc-1 ', 'doc-1', '', 'doc-2'],
    });
    expect(api.post).toHaveBeenCalledWith(
      `/academic-publication/grades/${VERSION_ID}/appeals`,
      { intent_id: 'a-1', grounds: 'Script page 3 unmarked', evidence_refs: ['doc-1', 'doc-2'] },
      { headers: { 'Idempotency-Key': 'a-1' } },
    );
  });

  it('sends corrected_value only for a CORRECT outcome', async () => {
    api.post.mockResolvedValue({ data: { id: APPEAL_ID } });
    await resolveGradeAppeal(APPEAL_ID, {
      intentId: 'r-1',
      outcome: 'CONFIRM',
      reason: 'Marking is correct',
      nextReviewNotice: 'Head of school',
      correctedValue: '45',
      conflictDeclared: false,
    });
    expect(api.post).toHaveBeenCalledWith(
      `/academic-publication/grades/appeals/${APPEAL_ID}/resolution`,
      {
        intent_id: 'r-1',
        outcome: 'CONFIRM',
        reason: 'Marking is correct',
        next_review_notice: 'Head of school',
        conflict_declared: false,
      },
      { headers: { 'Idempotency-Key': 'r-1' } },
    );
  });

  it('requires reason, notice and (for CORRECT) a corrected value', () => {
    const base = { appealId: APPEAL_ID, outcome: 'CORRECT' as const, reason: '', nextReviewNotice: '' };
    const errors = validateResolution(base);
    expect(errors.reason).toBeDefined();
    expect(errors.notice).toBeDefined();
    expect(errors.value).toBeDefined();
  });
});

describe('FR-012 filing refusals are explicit', () => {
  it('shows the deadline when the appeal window has closed (422)', async () => {
    api.post.mockRejectedValue(
      refusal(422, 'GRADE.APPEAL.DEADLINE_PASSED', { deadline_at: '2026-11-08T10:00:00.000Z' }),
    );
    render0(<FileAppealForm version={published} onFiled={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/grounds/i), 'Late');
    await userEvent.click(screen.getByTestId('appeal-submit'));
    expect(await screen.findByTestId('lifecycle-error-deadline')).toBeInTheDocument();
    expect(screen.getByTestId('appeal-deadline-fact')).toBeInTheDocument();
  });

  it('shows required and supplied evidence counts (422)', async () => {
    api.post.mockRejectedValue(
      refusal(422, 'GRADE.APPEAL.EVIDENCE_INSUFFICIENT', { required: 2, supplied: 0 }),
    );
    render0(<FileAppealForm version={published} onFiled={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/grounds/i), 'No evidence');
    await userEvent.click(screen.getByTestId('appeal-submit'));
    expect(await screen.findByTestId('appeal-evidence-fact')).toHaveTextContent(
      /required: 2; supplied: 0/i,
    );
  });

  it('shows the stage-disabled refusal (403) if the policy has no appeal stage', async () => {
    api.post.mockRejectedValue(refusal(403, 'GRADE.STAGE.DISABLED'));
    render0(<FileAppealForm version={published} onFiled={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/grounds/i), 'x');
    await userEvent.click(screen.getByTestId('appeal-submit'));
    expect(await screen.findByTestId('lifecycle-error-stage-disabled')).toBeInTheDocument();
  });
});

describe('FR-012 decision', () => {
  it('shows the conflicted-reviewer refusal (403)', async () => {
    api.post.mockRejectedValue(refusal(403, 'GRADE.REVIEW.CONFLICT'));
    render0(<ResolveAppealForm appealId={APPEAL_ID} onResolved={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/decision reason/i), 'Fine');
    await userEvent.type(screen.getByLabelText(/next review path/i), 'Board');
    await userEvent.click(screen.getByLabelText(/conflict of interest/i));
    await userEvent.click(screen.getByTestId('resolve-submit'));
    expect(await screen.findByTestId('lifecycle-error-reviewer-conflict')).toBeInTheDocument();
    expect(api.post.mock.calls[0][1].conflict_declared).toBe(true);
  });

  it('a CORRECT decision reports the linked correction and leaves the grade unchanged', async () => {
    const onResolved = vi.fn();
    api.post.mockResolvedValue({
      data: {
        id: APPEAL_ID,
        status: 'CORRECTED',
        next_review_notice: 'Re-approval by the head',
        correction_version_id: '88888888-8888-4888-8888-888888888888',
      },
    });
    render0(<ResolveAppealForm appealId={APPEAL_ID} onResolved={onResolved} />);
    await userEvent.click(screen.getByLabelText(OUTCOME_LABEL.CORRECT));
    await userEvent.type(screen.getByLabelText(/corrected value/i), '45');
    await userEvent.type(screen.getByLabelText(/decision reason/i), 'Page 3 unmarked');
    await userEvent.type(screen.getByLabelText(/next review path/i), 'Re-approval by the head');
    await userEvent.click(screen.getByTestId('resolve-submit'));
    const decided = await screen.findByTestId('appeal-decided');
    expect(decided).toHaveTextContent(/linked correction version was appended/i);
    expect(decided).toHaveTextContent(/published grade is unchanged/i);
    expect(api.post.mock.calls[0][1]).toMatchObject({ outcome: 'CORRECT', corrected_value: '45' });
  });
});
