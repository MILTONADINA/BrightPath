import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import { decideGradeVersion } from './academic-publication/grade-reviews';
import { publishGradeVersion } from './academic-publication/grade-publication';
import { changesOf, send } from '@/pages/university/research-catalogue/catalogue';
import { issueHandoverAuthority, revokeHandoverAuthority } from './transport/handover-authorities';
import { submitOption } from '@/pages/academic/options/submit-option';
import { backendApi, PRESS_AGAIN_NOTICE } from './backend-api-client';
import { writeLmsQuizKey } from './lms/lms-quiz.fetch';
import { publishLmsAssignment } from './lmsAssignmentModel';

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));

vi.mock('./auth/web-session', async (actual) => ({
  ...(await actual<typeof import('./auth/web-session')>()),
  currentCsrfToken: () => 'csrf-token',
}));

/**
 * INV-AUTHZ-610: a write refused for the second factor opens the confirm dialog
 * and is sent once more with the same Idempotency-Key.
 */
const sent: InternalAxiosRequestConfig[] = [];
const confirm = vi.fn<(purpose: string) => Promise<boolean>>();
const original = backendApi.defaults.adapter;
let unregister: () => void;
let refusals = 1;

beforeEach(() => {
  sent.length = 0;
  refusals = 1;
  confirm.mockReset().mockResolvedValue(true);
  unregister = registerStepUpHandler(confirm);
  backendApi.defaults.adapter = async (config) => {
    sent.push(config);
    const reply = { statusText: '', headers: { 'content-type': 'application/json' }, config };
    if (sent.length <= refusals) {
      throw new AxiosError('403', 'ERR_BAD_REQUEST', config, null, {
        ...reply,
        status: 403,
        data: { error: { code: 'SECURITY.STEP_UP.REQUIRED' } },
      });
    }
    return { ...reply, status: 200, data: { success: true, data: { question_id: 'q', version_no: 1, written: true } } };
  };
});

afterEach(() => {
  unregister();
  backendApi.defaults.adapter = original;
});

it.each(['draft', 'publish', 'select', 'confirm', 'withdraw'])(
  'J081 %s resumes the same intent exactly once after school duty verification',
  async (act) => {
    await submitOption(act, { organizationId: 'school', id: 'record' });
    expect(confirm.mock.calls).toEqual([['SCHOOL_DUTY']]);
    expect(sent).toHaveLength(2);
    const body = JSON.parse(sent[0].data);
    expect(body.intent_id).toBeTruthy();
    for (const req of sent) {
      expect(req.url).toBe(`/subject-options/${act}`);
      expect(req.data).toBe(sent[0].data);
      expect(req.headers['Idempotency-Key']).toBe(body.intent_id);
    }
  },
);

it.each(['decision', 'publication'])('AC2 %s resends the original intent once', async (action) => {
  if (action === 'decision') {
    await decideGradeVersion('version', { decision: 'APPROVE', reason: 'Checked', conflict_declared: false });
  } else {
    await publishGradeVersion('version', { intentId: 'idem-0001', audience: 'AUTHORIZED_STAFF' });
  }
  expect(confirm.mock.calls).toEqual([['SCHOOL_DUTY']]);
  expect(sent).toHaveLength(2);
  const intent = JSON.parse(sent[0].data).intent_id;
  expect(intent).toBeTruthy();
  for (const req of sent) {
    expect(req.url).toBe(`/academic-publication/grades/version/${action}`);
    expect(req.data).toBe(sent[0].data);
    expect(req.headers['Idempotency-Key']).toBe(intent);
  }
});

it.each(['draft', 'activation', 'revocation'] as const)('J022 %s retries only through the shared broker', async action => {
  const changes = changesOf('school');
  const change = action === 'revocation' ? changes.revocation('record', 'Withdraw') : changes[action]('BP-RESEARCH-001', 'v1', 'Resolution');
  await send(change);
  expect(confirm.mock.calls).toEqual([['SCHOOL_DUTY']]);
  expect(sent).toHaveLength(2);
  for (const req of sent) {
    expect(req.url).toBe(change.url);
    expect(JSON.parse(req.data)).toEqual(change.body);
    expect(req.headers['Idempotency-Key']).toBe(change.body.intent_id);
  }
});

it.each(['issue', 'revoke'])('J102 %s resends exactly once with the original key', async (action) => {
  if (action === 'issue') {
    await issueHandoverAuthority({ intent_id: 'idem-0001', student_id: 'learner', recipient_ref: 'adult',
      valid_from: '2027-01-01', valid_to: '2027-02-01', verification_ref: 'office', reason: 'Named' });
  } else await revokeHandoverAuthority('record', 'Ended', 'idem-0001');
  expect(confirm.mock.calls).toEqual([['SCHOOL_DUTY']]);
  expect(sent).toHaveLength(2);
  for (const req of sent) {
    expect(req.data).toBe(sent[0].data);
    expect(req.headers['Idempotency-Key']).toBe('idem-0001');
  }
});

const writes: [string, () => Promise<unknown>][] = [
  ['a quiz key write', () => writeLmsQuizKey('intent-1', 'quiz-1', 'question-1', {} as never)],
  ['an assignment publish', () => publishLmsAssignment('assignment-1', { intent_id: 'intent-1' } as never)],
];

describe.each(writes)('%s refused for the second factor', (_name, write) => {
  it('asks once and sends the same request with the same key', async () => {
    await expect(write()).resolves.toBeDefined();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(2);
    expect(sent[1].headers['Idempotency-Key']).toBe('intent-1');
    expect(sent[0].headers['Idempotency-Key']).toBe('intent-1');
    expect(sent[1].data).toBe(sent[0].data);
    expect(sent[1].url).toBe(sent[0].url);
    // One purpose, one power: never the purpose of another act.
    expect(confirm.mock.calls[0]).toEqual(['SCHOOL_DUTY']);
  });

  it('keeps the refusal when the dialog is cancelled', async () => {
    confirm.mockResolvedValue(false);
    await expect(write()).rejects.toMatchObject({ response: { status: 403 } });
    expect(sent).toHaveLength(1);
  });

  it('does not ask a second time when the resend is refused too', async () => {
    refusals = 2;
    await expect(write()).rejects.toMatchObject({ response: { status: 403 } });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(2);
  });
});

describe('a read refused for the second factor', () => {
  it.each(['get', 'head'])('%s is asked once and sent again', async (method) => {
    await expect(backendApi.request({ method, url: '/lms/quizzes' })).resolves.toBeDefined();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(2);
  });
});

describe('a write without an Idempotency-Key refused for the second factor', () => {
  it.each(['post', 'put', 'patch', 'delete'])('%s is confirmed and never sent twice', async (method) => {
    const notice = vi.spyOn(toast, 'info');
    await expect(backendApi.request({ method, url: '/lms/forums', data: {} })).rejects.toMatchObject({
      response: { status: 403 },
    });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(1);
    expect(notice).toHaveBeenCalledWith(PRESS_AGAIN_NOTICE);
    notice.mockRestore();
  });
});
