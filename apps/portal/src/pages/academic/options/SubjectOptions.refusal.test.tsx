import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backendApi';
import SubjectOptions from './SubjectOptions';

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'csrf-token',
}));

/** J081-AC6: the server's refusal body through the real shared transport. */
const sent: InternalAxiosRequestConfig[] = [];
const original = backendApi.defaults.adapter;
let named = false;
const page = (data: unknown[]) => ({ data, meta: { nextCursor: null } });

beforeEach(() => {
  sent.length = 0;
  named = false;
  backendApi.defaults.adapter = async (config) => {
    const reply = { statusText: '', headers: {}, config };
    if (config.method === 'get') {
      const kind = new URLSearchParams(config.url!.split('?')[1]).get('kind');
      const rows: Record<string, unknown[]> = {
        schools: [{ id: 'school', name: 'School' }],
        drafts: [{ id: 'draft', name: 'Languages', version: 1, subjects: [], subjectNames: [] }],
      };
      return { ...reply, status: 200, data: page(rows[kind ?? ''] ?? []) };
    }
    sent.push(config);
    if (named) return { ...reply, status: 201, data: { id: 'draft' } };
    throw new AxiosError('Request failed with status code 403', 'ERR_BAD_REQUEST', config, null, {
      ...reply,
      status: 403,
      data: { success: false, error: { code: 'FORBIDDEN', message: 'INVITE_AND_NAME_APPROVER' } },
    });
  };
});
afterEach(() => {
  backendApi.defaults.adapter = original;
});

it('J081-AC6 shows the invitation and sends the same intent once an approver is named', async () => {
  render(
    <MemoryRouter initialEntries={['/academic/options']}>
      <SubjectOptions />
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByRole('button', { name: 'School' }));
  const reason = await screen.findByRole('textbox', { name: /reason/i });
  fireEvent.change(reason, { target: { value: 'Reviewed' } });
  const publish = screen.getByRole('button', { name: /publish/i });
  fireEvent.click(publish);
  await screen.findByText('Invite and name a subject catalogue approver before publishing.');
  named = true;
  await waitFor(() => expect(screen.getByRole('button', { name: /publish/i })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: /publish/i }));
  await screen.findByText('Saved.');
  expect(sent).toHaveLength(2);
  expect(sent[1].headers['Idempotency-Key']).toBe(sent[0].headers['Idempotency-Key']);
});
