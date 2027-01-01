import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import ProgrammeDraftingPage from './ProgrammeDraftingPage';
import ProgrammePublishingPage from './ProgrammePublishingPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const school = vi.hoisted(() => ({ id: 'school-a' }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => school.id, profile: { id: 'me' } }),
}));
const page = (items: object[]) => ({ data: { items, next_cursor: null } });
const client = () => new QueryClient();

beforeEach(() => {
  api.post.mockReset().mockResolvedValue({ data: {} });
});

it('drafts a new version from a listed programme without a typed id', async () => {
  api.get.mockImplementation(async (url: string) =>
    url.endsWith('/departments')
      ? page([{ id: 'dep', name: 'Crops', code: 'CS' }])
      : page([
          { id: 'prog', department_id: 'dep', code: 'AGR', name: 'Agriculture', version_no: 2 },
        ])
  );
  render(
    <QueryClientProvider client={client()}>
      <ProgrammeDraftingPage />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Draft a new version of AGR' }));
  const dialog = within(screen.getByRole('dialog'));
  const fill = (label: RegExp, value: string) =>
    fireEvent.change(dialog.getByLabelText(label), { target: { value } });
  fill(/^Name/, 'Agriculture');
  fill(/Programme type/, 'degree');
  fill(/Duration/, '4.0');
  fill(/Total credits/, '480');
  fill(/Takes effect/, '2030-01-01T00:00');
  fill(/Reason/, 'senate');
  fireEvent.click(dialog.getByRole('button', { name: 'Save draft' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  expect(api.post.mock.calls[0][1]).toMatchObject({
    organization_id: 'school-a',
    programme_id: 'prog',
    department_id: 'dep',
    code: 'AGR',
    base_version: 2,
    total_credits: 480,
  });
  expect(api.post.mock.calls[0][2].headers['Idempotency-Key']).toBeTruthy();
});

it('offers only the newest unpublished draft, and never your own', async () => {
  const draft = {
    programme_id: 'p',
    department_id: 'd',
    program_type: 'degree',
    duration_years: '3.0',
    total_credits: 1,
    is_offered: true,
    effective_from: 'x',
    base_version: 0,
    reason: 'r',
    published_version_no: null,
    name: 'N',
  };
  api.get.mockResolvedValue(
    page([
      { ...draft, id: 'old', code: 'OLD', drafted_by: 'x', created_at: '2030-01-01' },
      { ...draft, id: 'new', code: 'NEW', drafted_by: 'x', created_at: '2030-02-01' },
      {
        ...draft,
        id: 'mine',
        programme_id: 'q',
        code: 'MINE',
        drafted_by: 'me',
        created_at: '2030-01-01',
      },
    ])
  );
  render(
    <QueryClientProvider client={client()}>
      <ProgrammePublishingPage />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Publish NEW' }));
  expect(screen.queryByRole('button', { name: 'Publish OLD', hidden: true })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Publish MINE', hidden: true })).toBeNull();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  expect(api.post.mock.calls[0][0]).toBe('/university/programmes/drafts/new/publish');
});

const waiting = (code: string) => ({
  id: code,
  programme_id: code,
  department_id: 'd',
  code,
  name: code,
  program_type: 'degree',
  duration_years: '3.0',
  total_credits: 1,
  is_offered: true,
  effective_from: 'x',
  base_version: 0,
  reason: 'r',
  drafted_by: 'x',
  created_at: '2030-01-01',
  published_version_no: null,
});

it('sends one intent again after a lost answer', async () => {
  api.get.mockResolvedValue(page([waiting('AGR')]));
  api.post.mockRejectedValueOnce(new Error('network lost'));
  render(
    <QueryClientProvider client={client()}>
      <ProgrammePublishingPage />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Publish AGR' }));
  const send = () =>
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }));
  send();
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  await waitFor(() =>
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' })
    ).toBeEnabled()
  );
  send();
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
  const key = (call: number) => api.post.mock.calls[call][2].headers['Idempotency-Key'];
  expect(key(1)).toBe(key(0));
});

it('never shows a draft of another school after a switch', async () => {
  api.get.mockImplementation(async (_url: string, options: { params: Record<string, string> }) =>
    page([waiting(options.params.organization_id === 'school-a' ? 'AAA' : 'BBB')])
  );
  const queries = client();
  const view = () => (
    <QueryClientProvider client={queries}>
      <ProgrammePublishingPage />
    </QueryClientProvider>
  );
  const shown = render(view());
  await screen.findByRole('button', { name: 'Publish AAA' });
  school.id = 'school-b';
  shown.rerender(view());
  expect(screen.queryByRole('button', { name: 'Publish AAA' })).toBeNull();
  await screen.findByRole('button', { name: 'Publish BBB' });
  school.id = 'school-a';
});
