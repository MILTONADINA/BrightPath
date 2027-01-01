import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import LearningAccessPage from './LearningAccessPage';
import { copy } from './strings';

const state = vi.hoisted(() => ({ school: 'school-a', request: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person' },
    getCurrentTenantId: () => 'tenant',
    getCurrentOrganizationId: () => state.school,
  }),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { request: state.request } }));

beforeEach(() => {
  state.school = 'school-a';
  state.request.mockReset();
});

it.each(['guardian_access', 'accommodations'] as const)(
  'drafts and publishes school terms through the generated %s operation',
  async (family) => {
    const root = `/lms/access/${family}`;
    let draft: object | undefined;
    state.request.mockImplementation(({ url, data }) => {
      if (url === `${root}/drafts`) draft = data;
      if (data) return Promise.resolve({ data: { id: 'version-1' } });
      const rows = draft
        ? [{ ...draft, id: 'version-1', label: 'Terms', version: 1, reviewable: true }]
        : [];
      return Promise.resolve({ data: { data: rows, nextCursor: null } });
    });
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <LearningAccessPage />
      </QueryClientProvider>
    );
    if (family === 'accommodations')
      fireEvent.click(screen.getByRole('tab', { name: copy.accommodations }));
    await screen.findByText(copy.empty);
    const form = screen.getByRole('button', { name: copy.save }).closest('form')!;
    for (const [name, value] of Object.entries({
      terms: 'Terms',
      reason: ' Why ',
      provenance: 'source',
      evidence: 'evidence',
      from: '2026-01-01T00:00',
      until: '2099-01-01T00:00',
    })) {
      fireEvent.change(form.querySelector(`[name="${name}"]`)!, { target: { value } });
    }
    fireEvent.submit(form);
    const publish = await screen.findByRole('button', { name: copy.publish });
    expect(draft).toMatchObject({
      content: 'Terms',
      reason: 'Why',
      state: 'approved',
      target: 'policy',
    });
    fireEvent.click(publish);
    await waitFor(() =>
      expect(state.request).toHaveBeenCalledWith(
        expect.objectContaining({
          url: `${root}/publication`,
          data: expect.objectContaining({ draftId: 'version-1' }),
        })
      )
    );
    const writes = state.request.mock.calls.map(([call]) => call).filter((call) => call.data);
    expect(writes).toHaveLength(2);
    for (const call of writes) expect(call.headers['Idempotency-Key']).toBe(call.data.intentId);
  }
);

it('explains the profile publication prerequisite and keeps withdrawal beside a refused draft', async () => {
  const current = {
    id: 'current',
    label: 'Current approval',
    target: 'guardian',
    version: 1,
    state: 'approved',
    current: true,
    published: true,
  };
  state.request.mockImplementation(({ url, params }) =>
    Promise.resolve({
      data: {
        data:
          params?.view === 'history' ||
          (!params?.view && !url.includes('view=')) ||
          url.includes('view=history')
            ? [
                current,
                {
                  ...current,
                  id: 'later',
                  version: 2,
                  label: 'Expired',
                  published: false,
                  reviewable: false,
                },
              ]
            : [],
        nextCursor: null,
      },
    })
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LearningAccessPage />
    </QueryClientProvider>
  );
  await screen.findByText('Current approval');
  expect(screen.getAllByRole('button', { name: copy.withdraw })).toHaveLength(1);
  expect(screen.queryByRole('button', { name: copy.publish })).toBeNull();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: copy.target }));
  fireEvent.click(await screen.findByRole('option', { name: copy.guardian }));
  await screen.findByText(/publish the LMS capability profile/i);
});

it('discards an earlier acting school response that arrives last', async () => {
  let finish: (value: object) => void = () => undefined;
  state.request
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    )
    .mockResolvedValue({ data: { data: [], nextCursor: null } });
  const client = new QueryClient();
  const page = (
    <QueryClientProvider client={client}>
      <LearningAccessPage />
    </QueryClientProvider>
  );
  const rendered = render(page);
  await waitFor(() => expect(state.request).toHaveBeenCalledTimes(1));
  state.school = 'school-b';
  rendered.rerender(
    <QueryClientProvider client={client}>
      <LearningAccessPage />
    </QueryClientProvider>
  );
  await screen.findByText(copy.empty);
  finish({ data: { data: [{ id: 'a', label: 'Earlier school' }], nextCursor: null } });
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByText('Earlier school')).toBeNull();
});
