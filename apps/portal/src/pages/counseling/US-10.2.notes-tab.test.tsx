/**
 * US-10.2 row anchor (VITEST-CASE, visible projection only). The notes tab
 * shows version history with author and time, "amend" appends a new version
 * against the latest version as its base, the original wording stays in the
 * history, and there is no edit-in-place or delete control. The server-side
 * clauses (assignment, referrer/administrator denial) are proven by the
 * backend row specs. Written, not run (owner order 2026-11-10).
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

import NotesTab from './workspace/NotesTab';

const CASE_ID = '60000000-0000-4000-8000-000000000001';
const AUTHOR = '70000000-0000-4000-8000-000000000007';
const V1 = {
  id: '80000000-0000-4000-8000-000000000001',
  version: 1,
  prev_version_id: null,
  author_principal_id: AUTHOR,
  body: 'Original wording',
  created_at: '2026-11-10T08:00:00.000Z',
};
const V2 = {
  id: '80000000-0000-4000-8000-000000000002',
  version: 2,
  prev_version_id: V1.id,
  author_principal_id: AUTHOR,
  body: 'Amended wording',
  created_at: '2026-11-11T08:00:00.000Z',
};

function renderWith(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

function failure(status: number, code = 'COUNSELING.CASE.NOT_FOUND') {
  return Object.assign(new Error('failed'), { response: { status, data: { code } } });
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
});

describe('US-10.2 notes tab', () => {
  it('BP-COUNSEL-CASE-NOTE-AC-001: amendments preserve the original version in the visible history', async () => {
    mockGet.mockResolvedValue({ data: { items: [V2, V1], next_cursor: null } });
    mockPost.mockResolvedValue({ data: { ...V2, id: '80000000-0000-4000-8000-000000000003', version: 3 } });
    renderWith(<NotesTab caseId={CASE_ID} />);

    const history = await screen.findByRole('list', { name: 'Note version history' });
    const rows = within(history).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(`Version 2 by ${AUTHOR.slice(0, 8)}`);
    expect(rows[0]).toHaveTextContent('Amends version 1');
    expect(rows[1]).toHaveTextContent('Original wording');
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^edit/i })).not.toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith(`/counseling/cases/${CASE_ID}/notes`, { params: { limit: 25 } });

    const submit = screen.getByRole('button', { name: 'Save amendment' });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Amend note (adds a new version)'), {
      target: { value: 'Third wording' },
    });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/counseling/cases/${CASE_ID}/notes`);
    expect(body).toMatchObject({ body: 'Third wording', base_version: 2 });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('offers a first note against base version 0 when the history is empty', async () => {
    mockGet.mockResolvedValue({ data: { items: [], next_cursor: null } });
    mockPost.mockResolvedValue({ data: V1 });
    renderWith(<NotesTab caseId={CASE_ID} />);

    expect(await screen.findByText('No notes yet.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('New note'), { target: { value: 'First' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0][1]).toMatchObject({ body: 'First', base_version: 0 });
  });

  it('shows the conflict message on a stale base version and writes nothing locally', async () => {
    mockGet.mockResolvedValue({ data: { items: [V1], next_cursor: null } });
    mockPost.mockRejectedValue(failure(409, 'COUNSELING.NOTE.VERSION_CONFLICT'));
    renderWith(<NotesTab caseId={CASE_ID} />);

    fireEvent.change(await screen.findByLabelText('Amend note (adds a new version)'), {
      target: { value: 'Late amendment' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save amendment' }));
    expect(await screen.findByText(/The note changed since you opened it/)).toBeInTheDocument();
    expect(screen.queryByText('Late amendment', { selector: 'p' })).not.toBeInTheDocument();
  });

  it('renders its own denied state on 404 without revealing the note', async () => {
    mockGet.mockRejectedValue(failure(404));
    renderWith(<NotesTab caseId={CASE_ID} />);
    expect(await screen.findByText('Not available')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Note version history' })).not.toBeInTheDocument();
  });
});
