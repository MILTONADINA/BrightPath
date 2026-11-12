/**
 * BPB-LMS-QUIZ-MODEL (feature 71) portal calls: quiz authoring and the
 * examiner key partition. NestJS backend only (`backendApi`), never Supabase.
 *
 * Every effectful call sends an `Idempotency-Key` header. Where the backend
 * DTO declares `intent_id` the same value is sent in the body; the PATCH DTO
 * declares none and the ValidationPipe forbids unknown fields, so PATCH sends
 * the header only. Exact decimals (`max_score`, `points`) stay strings end to
 * end: no Number() conversion anywhere in this module.
 *
 * There is no list endpoint in the spec, so this module deliberately exposes
 * no `GET /lms/quizzes`.
 */
import { isAxiosError } from 'axios';
import { backendApi } from '../backendApi';

export const LMS_QUIZ_QUESTION_TYPES = [
  'MULTIPLE_CHOICE',
  'TRUE_FALSE',
  'SHORT_ANSWER',
  'ESSAY',
  'MATCHING',
  'FILL_IN_THE_BLANK',
] as const;
export type LmsQuizQuestionType = (typeof LMS_QUIZ_QUESTION_TYPES)[number];

/** Mirrors LMS_QUIZ_KEY_READ_PURPOSES in the backend DTO. */
export const LMS_QUIZ_KEY_READ_PURPOSES = ['MARKING', 'MODERATION', 'APPEAL_REVIEW'] as const;
export type LmsQuizKeyReadPurpose = (typeof LMS_QUIZ_KEY_READ_PURPOSES)[number];

export interface LmsQuiz {
  id: string;
  title: string;
  assessment_category_version: string;
  class_id: string | null;
  subject_id: string | null;
  offering_id: string | null;
  status: string;
  row_version: number;
  created_at: string;
  updated_at: string;
}

export interface LmsQuizCreateInput {
  title: string;
  assessment_category_version: string;
  offering_id?: string;
  class_id?: string;
  subject_id?: string;
}

export interface LmsQuizUpdateInput {
  expected_row_version: number;
  title?: string;
  assessment_category_version?: string;
}

export interface LmsQuizPolicyInput {
  max_score: string;
  score_unit: string;
  score_precision: number;
  scoring_policy_ref: string;
  publication_policy_ref: string;
  timing_policy_ref: string;
  accommodation_policy_ref: string;
  attempt_policy_ref: string;
  delivery_policy_ref: string;
  integrity_policy_ref: string;
  proctoring_review_ref?: string;
  attempts_allowed: number;
  explanation_policy: string;
  duration_seconds: number;
  opens_at: string;
  closes_at: string;
  opens_inclusive: boolean;
  closes_inclusive: boolean;
  local_timezone: string;
  calendar_version: string;
}

/** Policy view: the bound immutable version (fields beyond these are passed through). */
export interface LmsQuizPolicy extends Record<string, unknown> {
  id: string;
  quiz_id: string;
  version_no: number;
  max_score?: string;
  opens_at: string;
  closes_at: string;
  created_at: string;
}

export interface LmsQuizQuestionInput {
  question_type: LmsQuizQuestionType;
  prompt: string;
  points: string;
  payload: Record<string, unknown>;
  accessibility: { text_alternative: string; locales?: Record<string, unknown> };
  explanation?: string;
}

export interface LmsQuizQuestion {
  id: string;
  quiz_id: string;
  question_type: LmsQuizQuestionType;
  version_no: number;
  position: number;
  prompt: string;
  points: string;
  payload: Record<string, unknown>;
  accessibility: Record<string, unknown>;
  created_at: string;
}

export interface LmsQuizVersion {
  id: string;
  quiz_id: string;
  version_no: number;
  question_order: unknown;
  created_at: string;
}

export interface LmsQuizReorderResult {
  status: string;
  version: LmsQuizVersion | null;
}

export interface LmsQuizKeyWriteInput {
  key_payload?: Record<string, unknown>;
  rubric_ref?: string;
}

/** Write acknowledgement: the backend never echoes the key. */
export interface LmsQuizKeyWriteAck {
  question_id: string;
  version_no: number;
  written: boolean;
}

export interface LmsQuizKeyRead {
  question_id: string;
  version_no: number;
  key_payload: unknown;
  rubric_ref: string | null;
  purpose: string;
}

function idem(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

const base = (quizId: string) => `/lms/quizzes/${encodeURIComponent(quizId)}`;

export async function createLmsQuiz(intentId: string, input: LmsQuizCreateInput): Promise<LmsQuiz> {
  const { data } = await backendApi.post<LmsQuiz>('/lms/quizzes', { ...input, intent_id: intentId }, idem(intentId));
  return data;
}

export async function updateLmsQuiz(intentId: string, quizId: string, input: LmsQuizUpdateInput): Promise<LmsQuiz> {
  const { data } = await backendApi.patch<LmsQuiz>(base(quizId), input, idem(intentId));
  return data;
}

export async function bindLmsQuizPolicy(
  intentId: string,
  quizId: string,
  input: LmsQuizPolicyInput,
): Promise<LmsQuizPolicy> {
  const { data } = await backendApi.put<LmsQuizPolicy>(
    `${base(quizId)}/policies`,
    { ...input, intent_id: intentId },
    idem(intentId),
  );
  return data;
}

export async function addLmsQuizQuestion(
  intentId: string,
  quizId: string,
  input: LmsQuizQuestionInput,
): Promise<LmsQuizQuestion> {
  const { data } = await backendApi.post<LmsQuizQuestion>(
    `${base(quizId)}/questions`,
    { ...input, intent_id: intentId },
    idem(intentId),
  );
  return data;
}

export async function reorderLmsQuizQuestions(
  intentId: string,
  quizId: string,
  questionIds: string[],
): Promise<LmsQuizReorderResult> {
  const { data } = await backendApi.put<LmsQuizReorderResult>(
    `${base(quizId)}/questions/order`,
    { question_ids: questionIds, intent_id: intentId },
    idem(intentId),
  );
  return data;
}

export async function writeLmsQuizKey(
  intentId: string,
  quizId: string,
  questionId: string,
  input: LmsQuizKeyWriteInput,
): Promise<LmsQuizKeyWriteAck> {
  const { data } = await backendApi.put<LmsQuizKeyWriteAck>(
    `${base(quizId)}/keys/${encodeURIComponent(questionId)}`,
    { ...input, intent_id: intentId },
    idem(intentId),
  );
  // Return only the acknowledgement fields so no caller can echo a key back.
  return { question_id: data.question_id, version_no: data.version_no, written: data.written };
}

export async function readLmsQuizKey(
  quizId: string,
  questionId: string,
  purpose: LmsQuizKeyReadPurpose,
): Promise<LmsQuizKeyRead> {
  // The backend answers `Cache-Control: private, no-store`; callers keep the
  // result in component memory only.
  const { data } = await backendApi.get<LmsQuizKeyRead>(
    `${base(quizId)}/keys/${encodeURIComponent(questionId)}`,
    { params: { purpose } },
  );
  return data;
}

/** Codes after which the UI shows a neutral denied state (no existence leak). */
const DENIED_CODES = new Set([
  'QUIZ_AUTHORITY_DENIED',
  'KEY_ACCESS_DENIED',
  'QUIZ_NOT_FOUND',
  'QUESTION_NOT_FOUND',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'FORBIDDEN',
]);

export interface LmsQuizApiError {
  code: string;
  path: string | null;
  reason: string | null;
  denied: boolean;
  message: string;
}

/** Reads the canonical `{ error: { code, details: { path, reason } } }` envelope. */
export function parseLmsQuizError(error: unknown): LmsQuizApiError {
  if (!isAxiosError(error) || !error.response) {
    return { code: 'NETWORK', path: null, reason: null, denied: false, message: 'Connection lost. Authoring is online-only; retry when connected.' };
  }
  const body = (error.response.data ?? {}) as Record<string, unknown>;
  const env = (typeof body.error === 'object' && body.error !== null ? body.error : body) as Record<string, unknown>;
  const details = (typeof env.details === 'object' && env.details !== null ? env.details : {}) as Record<string, unknown>;
  const code = typeof env.code === 'string' ? env.code : `HTTP_${error.response.status}`;
  const status = error.response.status;
  const denied = DENIED_CODES.has(code) || status === 403 || status === 404;
  return {
    code,
    path: typeof details.path === 'string' ? details.path : null,
    reason: typeof details.reason === 'string' ? details.reason : null,
    denied,
    message: denied
      ? 'This item is not available to you.'
      : typeof env.message === 'string'
        ? env.message
        : 'The request was refused.',
  };
}
