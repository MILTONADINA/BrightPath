/**
 * Feature 82 FR-015 (J168): the duty-rule screen. It sends the published
 * fields, never shows a failed read as empty, and draws the version a draft
 * starts from out of the server's answer.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

import DutyRulesPage from '@/pages/admin/academic-catalogues/DutyRulesPage';

const show = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DutyRulesPage />
    </QueryClientProvider>
  );
const page = (items: object[]) => ({
  data: { current_version: 3, items, next_cursor: null },
});

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset().mockResolvedValue({ data: {} });
});

describe('J168 duty-rule screen', () => {
  it('drafts the named pair from the current version of this school', async () => {
    api.get.mockResolvedValue(page([]));
    show();
    await screen.findByText('No drafts yet.');
    fireEvent.change(screen.getByLabelText(/Pairs that one person/), {
      target: { value: 'payroll.prepare, payroll.approve' },
    });
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Separate them' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith('/access/duty-rules/school/drafts', {
      organization_id: 'school-1',
      intent_id: expect.any(String),
      base_version: 3,
      reason: 'Separate them',
      pairs: [{ operation_a: 'payroll.prepare', operation_b: 'payroll.approve' }],
    });
  });

  it('approves an unapproved draft and publishes an approved one', async () => {
    const draft = {
      base_version: 3,
      pairs: [{ operation_a: 'a.b', operation_b: 'c.d' }],
      reason: 'r',
      drafted_by: 'x',
      drafted_at: '2027-01-01T00:00:00Z',
      publication: null,
    };
    api.get.mockResolvedValue(
      page([
        { ...draft, id: 'd1', approval: null },
        { ...draft, id: 'd2', approval: { approved_by: 'y' } },
      ])
    );
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls.map(([url]) => url)).toEqual([
      '/access/duty-rules/school/drafts/d1/approvals',
      '/access/duty-rules/school/drafts/d2/publications',
    ]);
  });

  it('says a failed read failed, with a retry, and shows no empty list', async () => {
    api.get.mockRejectedValue(new Error('offline'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText('No drafts yet.')).not.toBeInTheDocument();
  });

  it('says when the release does not offer the screen', async () => {
    api.get.mockRejectedValue({
      response: { data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } },
    });
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "This is not available in your school's release."
    );
  });
});
