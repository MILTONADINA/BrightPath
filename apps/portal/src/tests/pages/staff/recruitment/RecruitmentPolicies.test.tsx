import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Spec: features/feature-32-recruitment.md, Second person and picked references.

const { get, post, school } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), school: { id: 'school-a' } }));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post, patch: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => school.id }),
}));

import RecruitmentPolicies from '@/pages/staff/recruitment/RecruitmentPolicies';
import { ApplicationEntryForm } from '@/pages/staff/recruitment/components/ApplicationEntryForm';

const version = (id: string, version_no: number) => ({
  id, organization_id: 'school-a', version_no, policy_reference: `ref-${version_no}`,
  status: 'draft', required_application_fields: ['full_name'], approved_at: null,
});

const wrap = (node: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {node}
    </QueryClientProvider>,
  );

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  school.id = 'school-a';
});

describe('recruitment policy screen', () => {
  beforeEach(() => {
    get.mockResolvedValue({
      data: { data: [version('p2', 2), version('p1', 1)], meta: { hasMore: false, nextCursor: null } },
    });
  });

  it('lists the one school and offers only the newest draft for publication', async () => {
    post.mockResolvedValue({ data: version('p2', 2) });
    wrap(<RecruitmentPolicies />);
    fireEvent.click(await screen.findByRole('button', { name: 'Publish version 2' }));
    expect(screen.queryByRole('button', { name: 'Publish version 1' })).not.toBeInTheDocument();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/recruitment/policies/p2/publish');
    expect(get.mock.calls[0][1]).toMatchObject({ params: { organization_id: 'school-a' } });
  });

  it('keeps one intent through a lost answer and an undone edit', async () => {
    post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: version('p3', 3) });
    wrap(<RecruitmentPolicies />);
    const reference = screen.getByLabelText('Policy reference');
    fireEvent.change(reference, { target: { value: 'hiring-2027' } });
    const save = screen.getByRole('button', { name: 'Save policy draft' });
    fireEvent.click(save);
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.change(reference, { target: { value: 'hiring-2028' } });
    fireEvent.change(reference, { target: { value: 'hiring-2027' } });
    fireEvent.click(save);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('keeps the publication intent of a record through step-up and a school switch', async () => {
    post
      .mockRejectedValueOnce({ response: { status: 403, data: { error: { code: 'AUTH.MFA.REQUIRED' } }, headers: {} } })
      .mockResolvedValueOnce({ data: version('p2', 2) });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const tree = () => <QueryClientProvider client={client}><RecruitmentPolicies /></QueryClientProvider>;
    const view = render(tree());
    const publish = () => screen.findByRole('button', { name: 'Publish version 2' });
    fireEvent.click(await publish());
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    school.id = 'school-b';
    view.rerender(tree());
    await waitFor(() => expect(get.mock.calls[get.mock.calls.length - 1]?.[1]).toMatchObject({ params: { organization_id: 'school-b' } }));
    school.id = 'school-a';
    view.rerender(tree());
    const again = await publish();
    await waitFor(() => expect(again).toBeEnabled());
    fireEvent.click(again);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][2].headers['Idempotency-Key']).toBe(post.mock.calls[0][2].headers['Idempotency-Key']);
  });
});

describe('staff application entry', () => {
  it('records the entered fields against the picked requisition', async () => {
    post.mockResolvedValue({ data: { id: 'app-1' } });
    wrap(<ApplicationEntryForm requisitionId="req-1" />);
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: ' Ada Person ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record application' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/recruitment/requisitions/req-1/applications');
    expect(post.mock.calls[0][1].fields).toEqual({ full_name: 'Ada Person' });
    expect(await screen.findByText('Application recorded.')).toBeInTheDocument();
  });
});
