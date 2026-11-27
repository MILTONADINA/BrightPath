/**
 * FR-010 (BP-PROGRESSION-WITHDRAW-001): the withdraw client uses the single
 * per-enrolment route with Idempotency-Key = intent_id, keeps the reason
 * optional and minimal, never calls batch-withdraw, and classifies failures by
 * envelope code.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import * as client from '@/lib/api/enrolment-exit';
import { classifyWithdrawFailure } from '@/pages/enrolment-exit/withdraw-copy';

const ENROLMENT = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const INTENT = '0d1e2f3a-4b5c-4d6e-9f0a-1b2c3d4e5f60';
const envelope = (code: string, status = 409) => ({ response: { status, data: { error: { code } } } });

describe('FR-010 withdraw client', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.get.mockReset();
  });

  it('posts to the existing per-enrolment route with the intent id as Idempotency-Key', async () => {
    api.post.mockResolvedValue({ data: {} });
    await client.withdrawEnrolment(ENROLMENT, {
      effective_at: '2026-11-10T00:00:00+03:00',
      reason_code: 'VOLUNTARY',
      reason_text: '  Family moved  ',
      intent_id: INTENT,
    });
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/enrollments/${ENROLMENT}/withdraw`);
    expect(body).toEqual({
      effective_at: '2026-11-10T00:00:00+03:00',
      reason_code: 'VOLUNTARY',
      reason_text: 'Family moved',
      intent_id: INTENT,
    });
    expect(config.headers['Idempotency-Key']).toBe(INTENT);
  });

  it('omits an empty optional reason instead of sending it', async () => {
    api.post.mockResolvedValue({ data: {} });
    await client.withdrawEnrolment(ENROLMENT, {
      effective_at: '2026-11-10T00:00:00+03:00',
      reason_code: 'VOLUNTARY',
      reason_text: '   ',
      intent_id: INTENT,
    });
    expect('reason_text' in api.post.mock.calls[0][1]).toBe(false);
  });

  it('offers only the voluntary reason code and exposes no batch-withdraw call', () => {
    expect(client.WITHDRAW_REASON_CODES).toEqual(['VOLUNTARY']);
    expect(Object.keys(client).some((name) => /batch/i.test(name))).toBe(false);
  });

  it('reads the recorded exit, and answers null when none is recorded', async () => {
    api.get.mockResolvedValueOnce({ data: { exit_id: 'e' } });
    expect(await client.getEnrolmentExit(ENROLMENT)).toEqual({ exit_id: 'e' });
    expect(api.get).toHaveBeenCalledWith(`/enrollments/${ENROLMENT}/exit`);
    api.get.mockRejectedValueOnce(envelope('PERSISTENCE.RESOURCE.NOT_FOUND', 404));
    expect(await client.getEnrolmentExit(ENROLMENT)).toBeNull();
    api.get.mockRejectedValueOnce(envelope('AUTH.ROLE.INSUFFICIENT', 403));
    await expect(client.getEnrolmentExit(ENROLMENT)).rejects.toBeDefined();
  });

  it('classifies failures by envelope code; a lost response is not confirmed', () => {
    expect(classifyWithdrawFailure(new Error('Network Error')).kind).toBe('unconfirmed');
    expect(classifyWithdrawFailure(envelope('ENROLMENT.EXIT.NOT_ACTIVE')).kind).toBe('refused');
    expect(classifyWithdrawFailure(envelope('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST')).kind).toBe('reused');
    expect(classifyWithdrawFailure(envelope('AUTH.ROLE.INSUFFICIENT', 403)).kind).toBe('denied');
    expect(classifyWithdrawFailure(envelope('VALIDATION.FIELD_INVALID', 400)).message).toMatch(/future/);
    expect(classifyWithdrawFailure(envelope('RELEASE.OPERATION.DISABLED', 404)).kind).toBe('unavailable');
  });
});
