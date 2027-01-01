import { describe, expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backend-api-client';
import { dutyIntent, sendDuty, loadDrafts } from './duty-api';

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));

describe('J168 duty rules', () => {
  it('AC-D preserves one intent across loss, trimming, edits and undo but separates schools', async () => {
    const intents = new Map<string, string>();
    const prepare = (reason: string, school = 'school-a') => dutyIntent(intents, 'actor', school, '', {
      reason, base_version: 0, pairs: [{ operation_a: 'payroll.prepare', operation_b: 'payroll.approve' }],
    });
    const first = prepare('Separate');
    vi.mocked(backendApi.post).mockRejectedValueOnce(new Error('lost'));
    await expect(sendDuty(first)).rejects.toThrow('lost');
    expect(prepare('Changed').body.intent_id).not.toBe(first.body.intent_id);
    expect(prepare('Separate', 'school-b').body.intent_id).not.toBe(first.body.intent_id);
    expect(prepare(' Separate ')).toEqual(first);
    expect(backendApi.post).toHaveBeenCalledWith('/access/duty-rules/school/drafts', {
      organization_id: 'school-a', intent_id: first.body.intent_id, reason: 'Separate', base_version: 0,
      pairs: [{ operation_a: 'payroll.approve', operation_b: 'payroll.prepare' }],
    }, { headers: { 'Idempotency-Key': first.body.intent_id } });
  });

  it('AC1 platform decisions send no school; AC2 page carries exact school', async () => {
    const action = dutyIntent(new Map(), 'actor', null, '/draft/approvals');
    await sendDuty(action);
    expect(backendApi.post).toHaveBeenCalledWith('/access/duty-rules/platform/drafts/draft/approvals',
      { intent_id: action.body.intent_id }, { headers: { 'Idempotency-Key': action.body.intent_id } });
    vi.mocked(backendApi.get).mockRejectedValueOnce(new Error('denied'));
    await expect(loadDrafts('school-b', 'cursor')).rejects.toThrow('denied');
    expect(backendApi.get).toHaveBeenCalledWith('/access/duty-rules/school/drafts',
      { params: { organization_id: 'school-b', cursor: 'cursor', take: 20 } });
  });
});
