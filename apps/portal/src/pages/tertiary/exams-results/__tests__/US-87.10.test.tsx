/**
 * US-87.10 Results are moderated, immutable and separate from retake decisions
 * (BP-BLUEPRINT-0573-AC-001). Written, not run (owner order 2026-11-10).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: vi.fn() } }));

import { ResultsMarkCard } from '../ResultsMarkCard';
import { initialResultsState, publishBlock, resultsReducer, type ResultsRow } from '../results-state';
import { moderateTertiaryExamMark } from '@/lib/api/tertiary-exams-results';

const entry = {
  id: '11111111-1111-4111-8111-111111111111',
  registration_id: '22222222-2222-4222-8222-222222222222',
  mark_version: 1,
  script_pseudonym: '33333333-3333-4333-8333-333333333333',
  mark: '72.50',
  rubric_ref: 'R1',
  examined_version_ref: 'V1',
  created_at: '2026-11-12T09:00:00.000Z',
};
const approval = { id: 'a', mark_id: entry.id, approval_kind: 'moderation', conflict_check: 'clear', created_at: '' };

function rowWith(state = initialResultsState): ResultsRow {
  return resultsReducer(state, { type: 'entered', entry }).rows[0];
}

describe('US-87.10 results', () => {
  it('blocks publish of an unmoderated mark, without board approval, and when policy is missing', () => {
    const row = rowWith();
    expect(publishBlock(row, false)).toBe('NOT_MODERATED');
    expect(publishBlock({ ...row, moderation: approval }, false)).toBe('NO_BOARD_APPROVAL');
    expect(publishBlock({ ...row, moderation: approval, board: approval }, false)).toBeNull();
    expect(publishBlock({ ...row, moderation: approval, board: approval }, true)).toBe('POLICY_MISSING');
  });

  it('renders the publish button disabled with the reason, by pseudonym only', () => {
    render(<ResultsMarkCard row={rowWith()} policyMissing={false} dispatch={vi.fn()} onError={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Publish result' })).toBeDisabled();
    expect(screen.getByText(/until this mark is moderated/)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(entry.script_pseudonym))).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(entry.registration_id))).toBeNull();
  });

  it('moderation needs the conflict attestation before it can be sent', () => {
    render(<ResultsMarkCard row={rowWith()} policyMissing={false} dispatch={vi.fn()} onError={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Record moderation' })).toBeDisabled();
  });

  it('decisions are shown separately and never scheduled automatically', () => {
    render(<ResultsMarkCard row={rowWith()} policyMissing={false} dispatch={vi.fn()} onError={vi.fn()} />);
    expect(screen.getByText('Never scheduled automatically.', { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/only against a published result version/)).toBeInTheDocument();
  });

  it('a correction keeps the transcript and GPA source on the row', () => {
    const published = resultsReducer(
      resultsReducer(initialResultsState, { type: 'entered', entry }),
      {
        type: 'corrected',
        markId: entry.id,
        version: {
          id: 'v2',
          registration_id: entry.registration_id,
          result_version: 2,
          mark_id: entry.id,
          supersedes_id: 'v1',
          correction_reason: 'Marking error',
          transcript_source_ref: 'TR-9',
          gpa_source_ref: 'GPA-9',
          created_at: '',
        },
      },
    ).rows[0];
    render(<ResultsMarkCard row={published} policyMissing={false} dispatch={vi.fn()} onError={vi.fn()} />);
    expect(screen.getByText('TR-9')).toBeInTheDocument();
    expect(screen.getByText('GPA-9')).toBeInTheDocument();
  });

  it('sends the same intent id as body intent_id and Idempotency-Key', async () => {
    post.mockResolvedValueOnce({ data: approval });
    await moderateTertiaryExamMark('44444444-4444-4444-8444-444444444444', entry.id);
    const [, body, config] = post.mock.calls[0] as [string, Record<string, unknown>, { headers: Record<string, string> }];
    expect(body.intent_id).toBe('44444444-4444-4444-8444-444444444444');
    expect(body.conflict_check).toBe('clear');
    expect(config.headers['Idempotency-Key']).toBe('44444444-4444-4444-8444-444444444444');
  });
});
