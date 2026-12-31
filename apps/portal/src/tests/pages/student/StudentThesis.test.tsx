/**
 * Feature 77 FR-032: the student picks their own project and submits the
 * fingerprint of the chosen file. No project id is typed; a failed read is
 * never shown as empty; an unconfirmed submission keeps its intent.
 */
import { createHash, webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import StudentThesis from '@/pages/student/StudentThesis';

const PROJECT = '11111111-1111-4111-8111-111111111111';
const URL = `/university/research/${PROJECT}/submissions`;
const BYTES = 'exact thesis bytes';
const DIGEST = createHash('sha256').update(BYTES).digest('hex');
const receipt = { id: 's1', project_id: PROJECT, version: 2, receipt_id: 'RCPT-2', created_at: '2026-12-30T00:00:00Z' };
const page = (items: object[], next_cursor: string | null = null) => ({ data: { items, limit: 100, next_cursor } });

beforeAll(() => {
  if (!globalThis.crypto?.subtle) vi.stubGlobal('crypto', webcrypto);
});
beforeEach(() => {
  get.mockReset();
  post.mockReset();
  get.mockResolvedValue(page([{ id: PROJECT, title: 'Soil water study' }]));
});

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StudentThesis />
    </QueryClientProvider>,
  );
}

async function choose() {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /research project/i }));
  fireEvent.click(within(screen.getByRole('listbox')).getByText('Soil water study'));
  const file = new File([BYTES], 'thesis.pdf', { type: 'application/pdf' });
  Object.defineProperty(file, 'arrayBuffer', { value: () => Promise.resolve(new TextEncoder().encode(BYTES).buffer) });
  fireEvent.change(screen.getByLabelText(/thesis file/i), { target: { files: [file] } });
  const button = screen.getByRole('button', { name: /submit thesis/i });
  await waitFor(() => expect(button).toBeEnabled());
  return button;
}

describe('StudentThesis', () => {
  it('submits the picked project with the digest of the chosen file', async () => {
    post.mockResolvedValue({ data: receipt });
    show();
    fireEvent.click(await choose());
    expect(await screen.findByText(/RCPT-2/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/university/research/own/projects', { params: { limit: 100 } });
    const [url, body] = post.mock.calls[0] as [string, { intent_id: string; content_digest: string }];
    expect([url, body.content_digest]).toEqual([URL, DIGEST]);
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByText(/file is not uploaded/i)).toBeInTheDocument();
  });

  it('reads every page of the project list', async () => {
    get
      .mockResolvedValueOnce(page([{ id: 'a', title: 'First' }], 'a'))
      .mockResolvedValueOnce(page([{ id: PROJECT, title: 'Soil water study' }]));
    show();
    await choose();
    expect(get).toHaveBeenLastCalledWith('/university/research/own/projects', { params: { limit: 100, cursor: 'a' } });
  });

  it('says a failed read could not load, never that there is no project', async () => {
    get.mockRejectedValueOnce(new Error('boom'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/no research project/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^retry$/i }));
    expect(await screen.findByRole('combobox', { name: /research project/i })).toBeInTheDocument();
  });

  it('says so when the release does not offer the function', async () => {
    get.mockRejectedValueOnce({ response: { status: 503, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } } });
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent("This is not available in your school's release.");
  });

  it('says there is no project only when the list is empty', async () => {
    get.mockResolvedValueOnce(page([]));
    show();
    expect(await screen.findByText(/no research project is recorded for you/i)).toBeInTheDocument();
  });

  it('retries an unconfirmed submission with the same intent and bytes', async () => {
    post.mockRejectedValueOnce({ message: 'Network Error' }).mockResolvedValueOnce({ data: receipt });
    show();
    fireEvent.click(await choose());
    fireEvent.click(await screen.findByRole('button', { name: /retry submission/i }));
    expect(await screen.findByText(/RCPT-2/)).toBeInTheDocument();
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
  });
});
