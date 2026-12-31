/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt;
 * local-only intent states its device-loss/RPO and revocation boundary") for
 * the fee-policy publish confirmation (BP-FEE-POLICY-PUBLISH-001). The dialog
 * has no typed input, so the tab-loss assertion does not apply; the other two
 * carry the same bar as the attendance commit (`tests/pages/attendance/g52-commit-receipt.test.tsx`):
 *
 * - nothing reads as published before the server's 2xx receipt;
 * - a dropped network (no response) and a 5xx are "Not confirmed yet", never
 *   published, and the retry reuses the same intent (`Check again`).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({ publishFeeDraft: vi.fn() }));
vi.mock('./collection-api', () => api);

import { FeePublishDialog } from './FeePublishDialog';
import type { FeePolicyVersion } from './collection-types';

const UUID = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';

const draft: FeePolicyVersion = {
  id: 'd1',
  tenant_id: 't1',
  policy_id: 'd1',
  status: 'draft',
  revision: 3,
  version_no: null,
  organization_id: 'org-1',
  academic_year_id: '2026',
  name: 'Tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'days_after_issue',
  due_offset: 14,
  discount_precedence: ['sibling'],
  fee_structure_ids: [UUID],
  lines: [],
  created_by: 'u1',
  updated_by: 'u1',
  published_by: null,
  published_at: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};
const published: FeePolicyVersion = {
  ...draft,
  id: 'v1',
  status: 'published',
  version_no: 1,
  published_by: 'u1',
  published_at: '2026-11-02T00:00:00Z',
};

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const serverError = () =>
  Object.assign(new Error('bad gateway'), {
    isAxiosError: true,
    response: { status: 502, data: { error: { code: 'UPSTREAM', message: 'bad gateway' } } },
  });

beforeEach(() => {
  online.value = true;
  api.publishFeeDraft.mockReset();
});

describe('G5.2 fee-policy publish: published only with a server receipt', () => {
  it('shows no published state while the publish awaits its 2xx, then the server receipt', async () => {
    let answer: (value: typeof published) => void = () => undefined;
    api.publishFeeDraft.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      })
    );
    const onPublished = vi.fn();
    render(
      <FeePublishDialog draft={draft} open onClose={() => undefined} onPublished={onPublished} />
    );

    await userEvent.click(screen.getByRole('button', { name: 'Publish and freeze' }));
    expect(await screen.findByRole('button', { name: 'Publishing…' })).toBeDisabled();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onPublished).not.toHaveBeenCalled();

    await act(async () => answer(published));
    expect(onPublished).toHaveBeenCalledWith(published);
  });

  it.each([
    ['a network drop (no response)', networkDrop],
    ['a 5xx answer', serverError],
  ])(
    'leaves %s not confirmed, never published, and retries the same intent',
    async (_name, failure) => {
      api.publishFeeDraft.mockRejectedValueOnce(failure()).mockResolvedValueOnce(published);
      const onPublished = vi.fn();
      render(
        <FeePublishDialog draft={draft} open onClose={() => undefined} onPublished={onPublished} />
      );

      await userEvent.click(screen.getByRole('button', { name: 'Publish and freeze' }));
      expect(await screen.findByText('Not confirmed yet')).toBeInTheDocument();
      expect(onPublished).not.toHaveBeenCalled();

      await userEvent.click(screen.getByRole('button', { name: 'Check again' }));
      await waitFor(() => expect(onPublished).toHaveBeenCalledWith(published));
      expect(api.publishFeeDraft).toHaveBeenCalledTimes(2);
      expect(api.publishFeeDraft.mock.calls[1][0]).toBe(api.publishFeeDraft.mock.calls[0][0]);
    }
  );
});

describe('FR-015.b the publish dialog names the fees that cannot be published', () => {
  it('FR-015.b BP-FEE-POLICY-PUBLISH-001 lists missing_fees and does not offer publication', () => {
    const incomplete = {
      ...draft,
      preview_incomplete: true,
      missing_fees: ['Monthly bus (monthly)'],
    };
    render(
      <FeePublishDialog draft={incomplete} open onClose={() => undefined} onPublished={vi.fn()} />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Monthly bus (monthly)');
    expect(screen.getByRole('button', { name: 'Publish and freeze' })).toBeDisabled();
  });
});
