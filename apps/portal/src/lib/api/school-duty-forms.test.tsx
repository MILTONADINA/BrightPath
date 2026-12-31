import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssignmentAuthoringForm } from '@/components/lms/assignment-model/AssignmentAuthoringForm';
import { PublishPanel } from '@/components/lms/assignment-model/PublishPanel';
import { ExtensionRequestForm } from '@/components/lms/assignment-model/ExtensionRequestForm';
import { LatenessConsequenceForm } from '@/components/lms/assignment-model/LatenessConsequenceForm';
import { PublishTopicButton } from '@/components/lms/topics/PublishTopicButton';
import OverrideDialog from '@/components/lms/unlocking/OverrideDialog';
import ExaminerKeyWriteForm from '@/components/assessments/lms-quiz/ExaminerKeyWriteForm';
import LmsQuizPublishDialog from '@/components/assessments/lms-quiz/LmsQuizPublishDialog';
import { readinessFromRefusal } from '@/components/assessments/lms-quiz/lmsQuizTypes';
import { passThrough, StepUpContext } from '@/components/web-session/stepUpContext';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import { backendApi } from './backend-api-client';

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()), isBffSessionMode: () => true,
}));
vi.mock('./auth/web-session', async (actual) => ({
  ...(await actual<typeof import('./auth/web-session')>()), currentCsrfToken: () => 'test-token-1',
}));
vi.mock('@/components/lms/assignment-model/AnchorChooser', () => ({
  AnchorChooser: ({ onChange }: { onChange: (value: object) => void }) => (
    <button type="button" onClick={() => onChange({ kind: 'course_offering', course_offering_id: 'course' })}>Select course</button>
  ),
}));

const assignment = {
  id: 'draft', course_offering_id: 'course', subject_id: null, class_id: null, organization_id: 'school',
  title: 'Essay', description: 'Describe', instructions: null, anchor_kind: 'course_offering', assignment_version: 1,
  lifecycle_state: 'draft', policy_version: null, submission_format: null, created_at: '', updated_at: '',
};
const policy = {
  attempts_allowed: 1, score_precision: 0, max_score: '5', score_unit: 'points', submission_format: 'text_entry',
  due_local: '2026-11-20T17:00', accommodation_rule_ref: 'a', extension_rule_ref: 'b', lateness_rule_ref: 'c',
  correction_rule_ref: 'd', appeal_rule_ref: 'e',
} as const;
const quiz = { quiz_id: 'quiz', publication_id: 'p', version_no: 1, window_opens_at: '', window_closes_at: '' };
const confirm = vi.fn<(purpose: string) => Promise<boolean>>();
const done = vi.fn();
const sent: InternalAxiosRequestConfig[] = [];
const original = backendApi.defaults.adapter;
let unregister: () => void;
let refusals: number;

beforeEach(() => {
  done.mockReset();
  confirm.mockReset().mockResolvedValue(true);
  unregister = registerStepUpHandler(confirm);
  sent.length = 0;
  refusals = 1;
  backendApi.defaults.adapter = async (config) => {
    sent.push(config);
    const reply = { config, statusText: '', headers: { 'content-type': 'application/json' } };
    if (sent.length <= refusals) {
      throw new AxiosError('403', 'ERR_BAD_REQUEST', config, null, {
        ...reply, status: 403, data: { error: { code: 'SECURITY.STEP_UP.REQUIRED' } },
      });
    }
    const saved = config.method === 'patch' ? { title: 'Revision', assignment_version: 2 } : {};
    const data = { ...assignment, ...saved, assignment, policy, version_no: 1, written: true, question_id: 'question', result_version: 2 };
    return { ...reply, status: 200, data: { success: true, data } };
  };
});
afterEach(() => {
  cleanup();
  unregister();
  backendApi.defaults.adapter = original;
});

function mount(ui: React.ReactElement) {
  render(<QueryClientProvider client={new QueryClient()}>
    <StepUpContext.Provider value={{ ...passThrough, requestStepUp: confirm }}>{ui}</StepUpContext.Provider>
  </QueryClientProvider>);
}
function fill(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function button(name: string) {
  return screen.getByRole('button', { name });
}
function double(name: string) {
  const target = button(name);
  expect(target).toBeEnabled();
  act(() => { target.click(); target.click(); });
}
function draft() {
  mount(<AssignmentAuthoringForm />);
  fill(/^Title/, 'Essay');
  fill(/^Description/, 'Describe');
  fireEvent.click(button('Select course'));
}
const forms: [string, () => void | Promise<void>, () => unknown][] = [
  ['Create draft', draft, () => screen.getByText('Draft assignment')],
  ['Save draft changes', async () => {
    const remaining = refusals;
    refusals = 0;
    draft();
    fireEvent.click(button('Create draft'));
    await screen.findByText('Draft assignment');
    sent.length = 0;
    refusals = remaining;
    fill(/^Title/, 'Revision');
  }, () => expect(button('Save draft changes')).toBeDisabled()],
  ['Publish', () => mount(<PublishPanel assignment={assignment} policy={policy} publishedPolicy={null} onPublished={done} />),
    () => expect(done).toHaveBeenCalledTimes(1)],
  ['Record extension/correction', () => {
    mount(<ExtensionRequestForm assignment={assignment} current={null} onRecorded={done} />);
    fill(/^Reason/, 'More time');
    fill(/^New due/, policy.due_local);
  }, () => expect(done).toHaveBeenCalledTimes(1)],
  ['Record decision', () => {
    mount(<LatenessConsequenceForm assignmentId="assignment" factId="fact" onRecorded={done} onCancel={vi.fn()} />);
    fill(/^Reason/, 'More time');
  }, () => expect(done).toHaveBeenCalledTimes(1)],
  ['Publish topic', () => mount(<PublishTopicButton topicId="topic" baseVersion={1} onPublished={done} />),
    () => expect(done).toHaveBeenCalledTimes(1)],
  ['Record override', () => {
    mount(<OverrideDialog open courseId="course" moduleId="module" organizationId="school" moduleLabel="First" onClose={vi.fn()} />);
    fill(/^Corrected graph version/, '1');
    fill(/^Reason/, 'Correction');
  }, () => screen.getByText(/Override recorded/)],
  ['Save key', () => {
    mount(<ExaminerKeyWriteForm quizId="quiz" questionId="question" />);
    fill(/^Rubric reference/, 'rubric');
  }, () => screen.getByText(/Key recorded/)],
  ['Confirm and publish', () => {
    mount(<LmsQuizPublishDialog open quiz={quiz} organizationId="school" timezone="Africa/Nairobi"
      context={{ baseVersion: 1, calendarVersionId: 'calendar' }} readiness={{ ...readinessFromRefusal([]), cohortSize: 2 }}
      onClose={vi.fn()} onPublished={done} />);
    fill(/^Opens/, '2026-11-20T08:00');
    fill(/^Closes/, policy.due_local);
    fireEvent.click(button('Publish'));
  }, () => expect(done).toHaveBeenCalledTimes(1)],
];

function sameIntent() {
  expect(sent).toHaveLength(2);
  expect(sent[0].headers.get('Idempotency-Key')).toBeTruthy();
  expect(sent[1].headers.get('Idempotency-Key')).toEqual(sent[0].headers.get('Idempotency-Key'));
  expect(sent[1].data).toEqual(sent[0].data);
  expect(sent[1].url).toEqual(sent[0].url);
}

describe.each(forms)('INV-AUTHZ-610 %s', (name, setup, succeeded) => {
  it('double press sends once before proof and once after', async () => {
    let prove = () => {};
    confirm.mockImplementation(() => new Promise<boolean>((resolve) => { prove = () => resolve(true); }));
    await setup();
    double(name);
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    const beforeProof = sent.length;
    prove();
    expect(beforeProof).toBe(1);
    await waitFor(succeeded);
    expect(confirm.mock.calls).toEqual([['SCHOOL_DUTY']]);
    sameIntent();
  });
  it.each(['cancel', 'second refusal'])('%s ends the action', async (outcome) => {
    confirm.mockResolvedValue(outcome !== 'cancel');
    refusals = 2;
    await setup();
    double(name);
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(confirm.mock.calls).toEqual([['SCHOOL_DUTY']]);
    expect(done).not.toHaveBeenCalled();
    if (outcome === 'cancel') expect(sent).toHaveLength(1);
    else sameIntent();
  });
});

it('keeps draft intent after cancellation and rotates on edit and version change', async () => {
  confirm.mockResolvedValue(false);
  refusals = 3;
  draft();
  for (const count of [1, 2, 3]) {
    if (count === 3) fill(/^Title/, 'Edited');
    double('Create draft');
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(count));
    await waitFor(() => expect(button('Create draft')).toBeEnabled());
  }
  const ids = () => sent.map((req) => req.headers.get('Idempotency-Key'));
  expect(ids()[0]).toBeTruthy();
  expect(ids()[1]).toEqual(ids()[0]);
  expect(ids()[2]).not.toEqual(ids()[0]);
  double('Create draft');
  await screen.findByText('Draft assignment');
  expect(ids()[3]).toEqual(ids()[2]);
  const createIntent = ids()[3];
  fill(/^Title/, 'Revision');
  sent.length = 0;
  refusals = 1;
  confirm.mockResolvedValue(true);
  double('Save draft changes');
  await waitFor(sameIntent);
  expect(sent[0].method).toBe('patch');
  expect(ids()[0]).not.toEqual(createIntent);
});

it('keeps the draft intent for the same content: a trimmed space or an edit that was undone makes no second draft', async () => {
  confirm.mockResolvedValue(false);
  refusals = 4;
  draft();
  const send = async (count: number) => {
    double('Create draft');
    await waitFor(() => expect(sent).toHaveLength(count));
    await waitFor(() => expect(button('Create draft')).toBeEnabled());
  };
  await send(1);
  fill(/^Title/, 'Essay ');
  await send(2);
  fill(/^Title/, 'Other');
  await send(3);
  fill(/^Title/, 'Essay');
  await send(4);
  const ids = sent.map((req) => req.headers.get('Idempotency-Key'));
  expect(ids[1]).toEqual(ids[0]);
  expect(ids[2]).not.toEqual(ids[0]);
  expect(ids[3]).toEqual(ids[0]);
  expect(sent[1].data).toEqual(sent[0].data);
});
