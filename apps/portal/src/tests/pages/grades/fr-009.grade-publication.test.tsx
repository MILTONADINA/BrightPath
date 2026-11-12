/**
 * FR-009 (BP-GRADE-PUBLISH-001) — portal half: publish ONE approved version to
 * the exact authorized-staff audience, with a stable intent, and never offer a
 * learner/guardian audience or publish a non-approved version.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  listPublishedGrades,
  publishGradeVersion,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-publication';
import { PublishGradeDialog } from '@/components/grades/lifecycle-publication/PublishGradeDialog';

const VERSION_ID = '11111111-1111-4111-8111-111111111111';
const ASSESSMENT_ID = '22222222-2222-4222-8222-222222222222';

function version(overrides: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: VERSION_ID,
    assessment_id: ASSESSMENT_ID,
    learner_id: '33333333-3333-4333-8333-333333333333',
    version: 3,
    state: 'APPROVED',
    source: 'REVIEW',
    value: '42',
    value_status: 'ENTERED',
    max_value: '50',
    base_version: 2,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: 'actor',
    acted_at: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

function axiosError(status: number, code: string) {
  return Object.assign(new Error(code), {
    isAxiosError: true,
    response: { status, data: { error: { code, message: code } } },
  });
}

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
});

describe('FR-009 grade publication client', () => {
  it('posts one intent in the body and the Idempotency-Key header, audience authorized staff', async () => {
    api.post.mockResolvedValue({ data: version({ state: 'PUBLISHED', version: 4 }) });
    const out = await publishGradeVersion(VERSION_ID, {
      intentId: 'intent-1',
      audience: 'AUTHORIZED_STAFF',
    });
    expect(api.post).toHaveBeenCalledWith(
      `/academic-publication/grades/${VERSION_ID}/publication`,
      { intent_id: 'intent-1', audience: 'AUTHORIZED_STAFF' },
      { headers: { 'Idempotency-Key': 'intent-1' } },
    );
    expect(out.state).toBe('PUBLISHED');
  });

  it('reads the published projection with a keyset cursor and a limit never above 100', async () => {
    api.get.mockResolvedValue({
      data: { items: [], pagination: 'LIVE_KEYSET', next_cursor: null },
    });
    await listPublishedGrades({ assessmentId: ASSESSMENT_ID, cursor: 'c-1', limit: 500 });
    expect(api.get).toHaveBeenCalledWith('/academic-publication/grades/published', {
      params: { assessment_id: ASSESSMENT_ID, cursor: 'c-1', limit: 100 },
    });
  });
});

describe('FR-009 publish confirmation', () => {
  it('names the authorized-staff audience and offers no learner or guardian choice', () => {
    wrap(<PublishGradeDialog open version={version()} onClose={vi.fn()} onPublished={vi.fn()} />);
    expect(screen.getByTestId('publish-audience')).toHaveTextContent(/authorized staff only/i);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByText(/publish to (learner|guardian)/i)).toBeNull();
  });

  it('publishes an approved version and reports the published version', async () => {
    const onPublished = vi.fn();
    api.post.mockResolvedValue({ data: version({ state: 'PUBLISHED', version: 4 }) });
    wrap(<PublishGradeDialog open version={version()} onClose={vi.fn()} onPublished={onPublished} />);
    await userEvent.click(screen.getByTestId('publish-confirm'));
    const [, body, config] = api.post.mock.calls[0];
    expect(body.audience).toBe('AUTHORIZED_STAFF');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(onPublished).toHaveBeenCalledWith(expect.objectContaining({ state: 'PUBLISHED' }));
  });

  it.each(['DRAFT', 'SUBMITTED', 'REJECTED', 'WITHDRAWN'] as const)(
    'never sends a publication for a %s version',
    async (state) => {
      wrap(
        <PublishGradeDialog open version={version({ state })} onClose={vi.fn()} onPublished={vi.fn()} />,
      );
      expect(screen.getByTestId('publish-not-approved')).toBeInTheDocument();
      expect(screen.getByTestId('publish-confirm')).toBeDisabled();
      expect(api.post).not.toHaveBeenCalled();
    },
  );

  it('shows the server refusal for a stale or non-approved version', async () => {
    api.post.mockRejectedValue(axiosError(422, 'GRADE.PUBLICATION.NOT_APPROVED'));
    wrap(<PublishGradeDialog open version={version()} onClose={vi.fn()} onPublished={vi.fn()} />);
    await userEvent.click(screen.getByTestId('publish-confirm'));
    expect(await screen.findByTestId('lifecycle-error-not-approved')).toBeInTheDocument();
  });

  it('shows a stale-base refusal (409) instead of silently publishing', async () => {
    api.post.mockRejectedValue(axiosError(409, 'GRADE.VERSION.STALE_BASE'));
    wrap(<PublishGradeDialog open version={version()} onClose={vi.fn()} onPublished={vi.fn()} />);
    await userEvent.click(screen.getByTestId('publish-confirm'));
    expect(await screen.findByTestId('lifecycle-error-stale')).toBeInTheDocument();
  });
});
