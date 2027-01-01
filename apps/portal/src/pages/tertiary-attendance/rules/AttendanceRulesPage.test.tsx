/**
 * J148 AC3: the screen for a person who holds only the school's naming. The
 * server is a transport double; the ids it answers are the emittable ones.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backend-api-client';
import AttendanceRulesPage from './AttendanceRulesPage';

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'test-token-1',
}));
const acting = vi.hoisted(() => ({ school: 'school-a' }));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: acting.school, personId: 'holder' }),
}));

const version = (n: number, canPublish: boolean) => ({
  id: `draft-${n}`,
  programme_id: 'programme',
  version_no: n,
  status: 'DRAFT',
  rule: {
    requires_attendance: true,
    attended_statuses: ['present'],
    minimum_share_percent: 75,
    excused_treatment: 'LEFT_OUT',
  },
  effective_from: null,
  effective_to: null,
  can_publish: canPublish,
});

const original = backendApi.defaults.adapter;
let sent: InternalAxiosRequestConfig[];
let loseAnswers: number;

beforeEach(() => {
  sent = [];
  loseAnswers = 0;
  acting.school = 'school-a';
  backendApi.defaults.adapter = async (config) => {
    if (config.method === 'post') {
      sent.push(config);
      if (loseAnswers > 0) {
        loseAnswers -= 1;
        throw new AxiosError('lost', 'ERR_NETWORK', config);
      }
    }
    const school = (config.params as { organization_id?: string } | undefined)?.organization_id;
    const data = config.url?.endsWith('/programmes')
      ? [{ id: 'programme', name: school === 'school-a' ? 'Nursing' : 'Pharmacy', code: 'P1' }]
      : config.url?.endsWith('/versions')
        ? [version(2, true), version(1, false)]
        : [];
    return {
      config,
      status: 200,
      statusText: '',
      headers: { 'content-type': 'application/json' },
      data: { success: true, data: { data, meta: { hasMore: false, nextCursor: null } } },
    };
  };
});
afterEach(() => {
  backendApi.defaults.adapter = original;
});

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const view = (queries: QueryClient) => (
  <QueryClientProvider client={queries}>
    <AttendanceRulesPage />
  </QueryClientProvider>
);

async function chooseProgramme(name: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Programme' }));
  fireEvent.click(await screen.findByRole('option', { name: `P1 · ${name}` }));
}

async function fillDraft() {
  fireEvent.change(await screen.findByLabelText('Minimum share (per cent)'), {
    target: { value: '75' },
  });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'An excused absence' }));
  fireEvent.click(within(screen.getByRole('listbox')).getByText('Left out of the total'));
}

it('keeps one intent for one content through a lost answer and an undone edit', async () => {
  render(view(client()));
  await chooseProgramme('Nursing');
  await fillDraft();
  loseAnswers = 1;
  const save = screen.getByRole('button', { name: 'Save draft' });
  act(() => {
    save.click();
    save.click();
  });
  await screen.findByText(/Nothing was confirmed/);
  expect(sent).toHaveLength(1);
  const share = screen.getByLabelText('Minimum share (per cent)');
  fireEvent.change(share, { target: { value: '60' } });
  fireEvent.change(share, { target: { value: '75' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  await screen.findByText(/Draft saved/);
  expect(sent).toHaveLength(2);
  expect(sent[1].headers.get('Idempotency-Key')).toBe(sent[0].headers.get('Idempotency-Key'));
  expect(JSON.parse(String(sent[1].data))).toEqual({
    organization_id: 'school-a',
    programme_id: 'programme',
    requires_attendance: true,
    counted_statuses: ['present', 'late'],
    minimum_share_percent: 75,
    excused_treatment: 'LEFT_OUT',
    intent_id: sent[0].headers.get('Idempotency-Key'),
  });
});

it('offers only the draft this person may publish and sends the version reviewed', async () => {
  render(view(client()));
  await chooseProgramme('Nursing');
  const publish = await screen.findByRole('button', { name: 'Publish version 2' });
  expect(screen.queryByRole('button', { name: 'Publish version 1' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Reason for publishing'), {
    target: { value: ' Reviewed ' },
  });
  fireEvent.click(publish);
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0].url).toContain('/tertiary/attendance-rules/drafts/draft-2/publication');
  expect(JSON.parse(String(sent[0].data))).toEqual({
    organization_id: 'school-a',
    version_no: 2,
    reason: 'Reviewed',
    intent_id: sent[0].headers.get('Idempotency-Key'),
  });
});

it('shows nothing of the other school after the acting school changes', async () => {
  const queries = client();
  const { rerender } = render(view(queries));
  await chooseProgramme('Nursing');
  await screen.findByRole('button', { name: 'Publish version 2' });
  acting.school = 'school-b';
  rerender(view(queries));
  expect(screen.queryByText(/Nursing/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Publish version 2' })).toBeNull();
  await chooseProgramme('Pharmacy');
});
