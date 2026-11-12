/**
 * FR-007 (BP-BLUEPRINT-0654-001) portal cutover: the legacy direct paths are gone from the
 * portal API layer. Multipart upload into assignment storage is refused before any request,
 * no `file_urls` field or learner id is ever sent, and publish / submit / grade / return go
 * through the journey routes with intent_id equal to the Idempotency-Key.
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  gradeSubmission,
  publishAssignment,
  returnSubmission,
  submitAssignment,
  uploadAssignmentFile,
  uploadSubmissionFile,
} from '@/lib/api/assignments/core';
import { gradeAssignmentSubmission, submitAssignment as lmsSubmit } from '@/lib/api/lms/materials';
import { journeyErrorCode } from '@/hooks/queries/useLmsAssignmentJourney';

const A = '00000000-0000-4000-8000-00000000000a';
const T = '00000000-0000-4000-8000-00000000000c';

function lastPost() {
  const [url, body, config] = api.post.mock.calls[api.post.mock.calls.length - 1];
  return { url: String(url), body: body as Record<string, unknown>, headers: (config?.headers ?? {}) as Record<string, string> };
}

describe('FR-007 legacy assignment write paths are removed or denied in the portal', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('FR-007 refuses multipart uploads before any request, by code', async () => {
    const file = new File(['x'], 'work.pdf', { type: 'application/pdf' });
    await expect(uploadAssignmentFile(A, file)).rejects.toSatisfy(
      (e: unknown) => journeyErrorCode(e) === 'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
    );
    await expect(uploadSubmissionFile(T, file)).rejects.toSatisfy(
      (e: unknown) => journeyErrorCode(e) === 'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('FR-007 submits an attempt with opaque file ids only and no learner id or file_urls', async () => {
    api.post.mockResolvedValue({ status: 201, data: { attemptId: T, attemptNo: 1, state: 'COMMITTED', submitted: true, lateness: 'ON_TIME' } });
    const fileId = '00000000-0000-4000-8000-0000000000f1';
    const receipt = await submitAssignment(A, { text_content: 'My answer', fileIds: [fileId] });
    const { url, body, headers } = lastPost();
    expect(url).toBe(`/assignments/${A}/attempts`);
    expect(body).toEqual({ intent_id: expect.any(String), text: 'My answer', linkUrl: undefined, fileIds: [fileId] });
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    expect(receipt).toMatchObject({ id: T, attemptNo: 1, submitted: true, replayed: false });

    const legacyInput = { submission_text: 'Again', file_urls: ['https://storage.example/x.pdf'] };
    await lmsSubmit(A, 'some-other-person', legacyInput);
    const second = lastPost();
    expect(second.url).toBe(`/assignments/${A}/attempts`);
    expect(JSON.stringify(second.body)).not.toContain('file_urls');
    expect(JSON.stringify(second.body)).not.toContain('some-other-person');
    expect(JSON.stringify(second.body)).not.toContain('student');
  });

  it('FR-007 a retry of the same submission reuses the same intent id', async () => {
    api.post.mockRejectedValueOnce({ code: 'ERR_NETWORK' });
    api.post.mockResolvedValueOnce({ status: 200, data: { attemptId: T, attemptNo: 1, state: 'COMMITTED', submitted: true, lateness: null } });
    await expect(submitAssignment(A, { text_content: 'Same' })).rejects.toBeTruthy();
    const firstIntent = lastPost().body.intent_id;
    const replay = await submitAssignment(A, { text_content: 'Same' });
    expect(lastPost().body.intent_id).toBe(firstIntent);
    expect(replay.replayed).toBe(true);
  });

  it('FR-007 refuses notes rather than dropping them silently', async () => {
    await expect(submitAssignment(A, { text_content: 'x', submission_notes: 'note' })).rejects.toSatisfy(
      (e: unknown) => journeyErrorCode(e) === 'VALIDATION.FIELD_INVALID',
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('FR-007 publish goes through the publication route, never the PATCH flag flip', async () => {
    api.post.mockResolvedValue({ status: 201, data: { publicationId: 'p1', version: 1, audienceCount: 30 } });
    const receipt = await publishAssignment(A, 0);
    const { url, body, headers } = lastPost();
    expect(url).toBe(`/assignments/${A}/publications`);
    expect(body).toEqual({ intent_id: expect.any(String), version: 0 });
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    expect(api.patch).not.toHaveBeenCalled();
    expect(receipt).toMatchObject({ id: A, version: 1, audienceCount: 30 });
  });

  it('FR-007 grade and return record versioned results with a decimal-string score', async () => {
    api.post.mockResolvedValue({ status: 201, data: { resultId: 'r1', resultVersion: 1, state: 'DRAFT' } });
    await gradeSubmission({ submission_id: T, score: 17.5, feedback: ' Good ' });
    expect(lastPost()).toMatchObject({
      url: `/assignments/submissions/${T}/results`,
      body: { score: '17.5', feedback: 'Good', action: 'SAVE', baseResultVersion: 0 },
    });

    await returnSubmission(T, { score: '18.00', baseResultVersion: 1 });
    expect(lastPost().body).toMatchObject({ score: '18.00', action: 'RETURN', baseResultVersion: 1 });

    await gradeAssignmentSubmission(T, 'grader', { score: '19.25' });
    expect(lastPost().body).toMatchObject({ score: '19.25', action: 'SAVE' });
    expect(api.patch).not.toHaveBeenCalled();
    expect(api.post.mock.calls.every(([url]) => !String(url).endsWith('/grade'))).toBe(true);

    await expect(gradeSubmission({ submission_id: T, score: 0.1 + 0.2 })).rejects.toSatisfy(
      (e: unknown) => journeyErrorCode(e) === 'VALIDATION.FIELD_INVALID',
    );
  });

  it('FR-007 writes nothing while offline', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    await expect(submitAssignment(A, { text_content: 'x' })).rejects.toSatisfy(
      (e: unknown) => journeyErrorCode(e) === 'CLIENT.OFFLINE',
    );
    expect(api.post).not.toHaveBeenCalled();
  });
});
