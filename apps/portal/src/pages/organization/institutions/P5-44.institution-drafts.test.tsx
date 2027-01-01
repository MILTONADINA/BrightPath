/**
 * P5-44 (IS-AC1..7): the set-up page acts in the caller's own school; a draft
 * refused for the second factor is confirmed by the shared transport, sent once
 * more with the same intent and saved once.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backendApi';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import InstitutionSetupPage from './InstitutionSetupPage';

const SCHOOL = '22222222-2222-4222-8222-222222222222';
const acting = vi.hoisted(() => ({ organizationId: '' }));

vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: acting.organizationId }),
}));
vi.mock('@/components/navigation/capability-projection', () => ({
  useIsOperationAdmitted: () => false,
}));
vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'csrf-token',
}));

const DRAFT = {
  id: '33333333-3333-4333-8333-333333333333',
  draft_no: 1,
  base_version_no: 0,
  drafted_by: 'someone',
  created_at: '2027-01-01T00:00:00Z',
  institution_type: 'SECONDARY',
  local_label: null,
};

const sent: InternalAxiosRequestConfig[] = [];
const confirm = vi.fn<(purpose: string) => Promise<boolean>>();
const original = backendApi.defaults.adapter;
let unregister: () => void;
let refusal: { status: number; code: string } | null;
let refusals = 0;
let saved = false;

const writes = () => sent.filter((c) => c.method === 'post');

beforeEach(() => {
  acting.organizationId = SCHOOL;
  sent.length = 0;
  refusal = null;
  refusals = 0;
  saved = false;
  confirm.mockReset().mockResolvedValue(true);
  unregister = registerStepUpHandler(confirm);
  backendApi.defaults.adapter = async (config) => {
    sent.push(config);
    const reply = { statusText: '', headers: { 'content-type': 'application/json' }, config };
    const url = config.url ?? '';
    if (config.method === 'post' && refusal && refusals > 0) {
      refusals -= 1;
      throw new AxiosError(String(refusal.status), 'ERR_BAD_REQUEST', config, null, {
        ...reply,
        status: refusal.status,
        data: { error: { code: refusal.code } },
      });
    }
    if (config.method === 'post') saved = true;
    const data = url.endsWith('taxonomy-draft')
      ? { draft: saved ? DRAFT : null, current_version_no: 0 }
      : url.endsWith('policy/draft')
        ? { draft: null, current_version_no: 0 }
        : { items: [], next_before_version_no: null };
    return { ...reply, status: 200, data: { success: true, data } };
  };
});

afterEach(() => {
  unregister();
  backendApi.defaults.adapter = original;
});

const open = () =>
  render(
    <MemoryRouter>
      <InstitutionSetupPage />
    </MemoryRouter>,
  );

const saveClassification = async () => {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /^Classification/ }));
  fireEvent.click(await screen.findByRole('option', { name: 'Secondary' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save classification draft' }));
};

describe('P5-44 institution set-up drafts', () => {
  it('reads and writes the caller’s own school only', async () => {
    open();
    await saveClassification();
    await screen.findByRole('button', { name: 'Publish reviewed draft' });
    for (const request of sent) {
      expect(request.url).toContain(`/organization/institutions/${SCHOOL}/`);
    }
  });

  it('confirms the second factor, resends the same intent and saves once', async () => {
    refusal = { status: 403, code: 'SECURITY.STEP_UP.REQUIRED' };
    refusals = 1;
    open();
    await saveClassification();
    await screen.findByRole('button', { name: 'Publish reviewed draft' });
    expect(confirm).toHaveBeenCalledTimes(1);
    const [first, second] = writes();
    expect(writes()).toHaveLength(2);
    expect(second.data).toBe(first.data);
    expect(second.headers['Idempotency-Key']).toBe(first.headers['Idempotency-Key']);
    expect(JSON.parse(first.data).intent_id).toBe(first.headers['Idempotency-Key']);
  });

  it('keeps one intent for one content through a cancelled confirmation', async () => {
    refusal = { status: 403, code: 'SECURITY.STEP_UP.REQUIRED' };
    refusals = 1;
    confirm.mockResolvedValue(false);
    open();
    await saveClassification();
    expect(await screen.findByText(/second factor was not confirmed/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save classification draft' }));
    await waitFor(() => expect(writes()).toHaveLength(2));
    expect(writes()[1].headers['Idempotency-Key']).toBe(writes()[0].headers['Idempotency-Key']);
  });

  it('says another person must publish the author’s own draft', async () => {
    saved = true;
    refusal = { status: 403, code: 'SECURITY.VERSION.SELF_APPROVAL' };
    refusals = 1;
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish reviewed draft' }));
    expect(await screen.findByText(/Another person must publish this draft/)).toBeTruthy();
    expect(JSON.parse(writes()[0].data)).toMatchObject({ draft_id: DRAFT.id, draft_no: 1 });
  });
});
