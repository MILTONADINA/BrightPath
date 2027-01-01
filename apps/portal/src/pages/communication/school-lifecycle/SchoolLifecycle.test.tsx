/** Feature 09 J009/J010: keyset lists, supersede from the screen, failed reads. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SchoolAudiencesPage from './SchoolAudiencesPage';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/lib/api/conversation-pages', () => ({
  fetchBackendConversationPage: async () => ({
    data: [{ id: 'talk-1', title: 'Term notices', createdAt: '2026-12-01' }],
  }),
}));

const version = (id: string, n: number, inForce = true) => ({
  id,
  version: n,
  purpose: 'payer_notices',
  locale: 'sw',
  in_force: inForce,
  created_at: '2026-12-01T08:00:00Z',
});
const page = (items: unknown[], next: string | null = null) => ({
  data: { items, pagination: 'LIVE_KEYSET', total: items.length, limit: 25, next_cursor: next },
});
type Params = { cursor?: string };
let published: (params: Params) => unknown;
let candidates: (params: Params) => unknown;

beforeEach(() => {
  vi.clearAllMocks();
  published = () => page([version('aud-2', 2), version('aud-1', 1, false)]);
  candidates = () =>
    page([
      { relationship_id: 'rel-1', guardian_name: 'Guardian One', learner_name: 'Learner One' },
    ]);
  transport.post.mockResolvedValue({ data: {} });
  transport.get.mockImplementation(async (url: string, config: { params: Params }) => {
    if (url.endsWith('/member-candidates')) return candidates(config.params);
    if (url.endsWith('/drafts')) return page([]);
    return published(config.params);
  });
});
afterEach(cleanup);

function mount() {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={cache}>
      <SchoolAudiencesPage />
    </QueryClientProvider>
  );
}
const publishedList = () => screen.getByRole('region', { name: 'Published versions' });

describe('school audiences', () => {
  it('walks the published list by cursor, forwards and back', async () => {
    published = ({ cursor: after }) =>
      after ? page([version('aud-9', 9)]) : page([version('aud-2', 2)], 'aud-2');
    mount();
    await within(publishedList()).findByText(/version 2/);
    fireEvent.click(within(publishedList()).getByRole('button', { name: 'Next' }));
    await within(publishedList()).findByText(/version 9/);
    expect(transport.get).toHaveBeenCalledWith('/communication/audiences', {
      params: { organization_id: 'school-1', cursor: 'aud-2', limit: 25 },
    });
    expect(within(publishedList()).getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.click(within(publishedList()).getByRole('button', { name: 'Previous' }));
    await within(publishedList()).findByText(/version 2/);
  });

  it('walks the member candidates by cursor', async () => {
    candidates = ({ cursor: after }) =>
      page(
        [
          {
            relationship_id: after ? 'rel-2' : 'rel-1',
            guardian_name: after ? 'Guardian Two' : 'Guardian One',
            learner_name: 'L',
          },
        ],
        after ? null : 'rel-1'
      );
    mount();
    await screen.findByLabelText('Guardian One, for L');
    fireEvent.click(screen.getByRole('button', { name: 'Next members' }));
    await screen.findByLabelText('Guardian Two, for L');
  });

  it('replaces only a version in force, with its purpose and the superseded id', async () => {
    mount();
    await within(publishedList()).findByText(/version 2/);
    expect(
      within(publishedList()).getAllByRole('button', { name: /^Replace version/ })
    ).toHaveLength(1);
    fireEvent.click(within(publishedList()).getByRole('button', { name: 'Replace version 2' }));
    expect(screen.getByText(/This draft replaces version 2/)).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Conversation/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Term notices' }));
    fireEvent.click(await screen.findByLabelText('Guardian One, for Learner One'));
    fireEvent.change(screen.getByRole('textbox', { name: /Reason/ }), {
      target: { value: 'Members changed' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(1));
    expect(transport.post.mock.calls[0][1]).toMatchObject({
      purpose: 'payer_notices',
      locale: 'sw',
      supersedes_audience_id: 'aud-2',
      member_relationship_ids: ['rel-1'],
    });
    await waitFor(() => expect(screen.queryByText(/This draft replaces/)).not.toBeInTheDocument());
  });

  it('shows a failed list read as failed, never as empty', async () => {
    published = () => {
      throw { response: { status: 503 } };
    };
    mount();
    expect(
      await within(publishedList()).findByText('Could not load. Try again.')
    ).toBeInTheDocument();
    expect(within(publishedList()).queryByText('Nothing published.')).not.toBeInTheDocument();
  });
});
