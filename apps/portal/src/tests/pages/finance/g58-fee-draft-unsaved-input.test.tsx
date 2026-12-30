import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import {
  ELSEWHERE_TEXT,
  LEAVE_PROBE_NAME,
  renderWithLeaveProbe,
} from '@/tests/components/unsaved-input/guarded-screen-harness';
import type { FeePolicyVersion } from '@/pages/finance/collection/collection-types';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
const api = vi.hoisted(() => ({
  createFeeDraft: vi.fn(),
  updateFeeDraft: vi.fn(),
}));
vi.mock('@/pages/finance/collection/collection-api', () => api);
vi.mock(
  '@/contexts/AuthContext',
  async () => (await import('@/tests/components/unsaved-input/fee-choice-doubles')).auth
);
vi.mock(
  '@/lib/api/backend-api-client',
  async () => (await import('@/tests/components/unsaved-input/fee-choice-doubles')).api
);
vi.mock(
  '@/lib/api/academic-list-pages',
  async () => (await import('@/tests/components/unsaved-input/fee-choice-doubles')).academic
);
vi.mock(
  '@/lib/api/financial/fee-structure-pages',
  async () => (await import('@/tests/components/unsaved-input/fee-choice-doubles')).structures
);

import { FeeDraftEditor } from '@/pages/finance/collection/FeeDraftEditor';

const draft: FeePolicyVersion = {
  id: 'd1',
  tenant_id: 't1',
  policy_id: 'd1',
  status: 'draft',
  revision: 3,
  version_no: null,
  organization_id: '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11',
  academic_year_id: '44444444-4444-4444-8444-444444444444',
  name: 'Tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: ['55555555-5555-4555-8555-555555555555'],
  lines: [],
  created_by: 'u1',
  updated_by: 'u1',
  published_by: null,
  published_at: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

function renderEditor(onSaved = vi.fn()) {
  return renderWithLeaveProbe(
    <FeeDraftEditor draft={draft} onSaved={onSaved} onCancel={vi.fn()} />
  );
}

/** Save works once the editor's lists have answered. */
async function save() {
  await screen.findByRole('option', { name: '2026' });
  await screen.findByRole('button', { name: /Tuition levy/ });
  fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
}

function rename(value: string) {
  fireEvent.change(screen.getByLabelText(/^Fee name/), { target: { value } });
}

describe('G5.8 unsaved input: fee policy drafts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online.value = true;
  });

  it('warns on in-app navigation with an edited draft, and Stay keeps the edit', async () => {
    renderEditor();
    rename('Tuition term 2');

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText(/^Fee name/)).toHaveValue('Tuition term 2');
    expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
  });

  it('Leave discards the edit and navigates away', async () => {
    renderEditor();
    rename('Tuition term 2');

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
  });

  it('a refused save keeps the edited name and shows the refusal; leaving still warns', async () => {
    api.updateFeeDraft.mockRejectedValue({
      response: {
        status: 409,
        data: { error: { code: 'FEE.DRAFT.REVISION_STALE' } },
        headers: { 'x-request-id': 'req-1' },
      },
    });
    renderEditor();
    rename('Tuition term 2');
    await save();

    await waitFor(() => expect(api.updateFeeDraft).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Fee name/)).toHaveValue('Tuition term 2');

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('a saved draft does not warn when leaving', async () => {
    api.updateFeeDraft.mockResolvedValue({ ...draft, name: 'Tuition term 2', revision: 4 });
    const onSaved = vi.fn();
    renderEditor(onSaved);
    rename('Tuition term 2');
    await save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Cancel with an edited draft shows the dialog; Stay keeps the edit; Leave discards', async () => {
    const onCancel = vi.fn();
    renderWithLeaveProbe(<FeeDraftEditor draft={draft} onSaved={vi.fn()} onCancel={onCancel} />);
    rename('Tuition term 2');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText(/^Fee name/)).toHaveValue('Tuition term 2');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
  });

  it('Cancel with an unedited draft closes at once, with no dialog', () => {
    const onCancel = vi.fn();
    renderWithLeaveProbe(<FeeDraftEditor draft={draft} onSaved={vi.fn()} onCancel={onCancel} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
