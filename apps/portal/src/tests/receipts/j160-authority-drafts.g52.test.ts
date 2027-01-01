/**
 * INV-VERIFY-191, J160-AUTHORITY-DATA: one intent per content and school. An
 * unknown outcome, a coded refusal and an undone edit keep the intent; only a
 * success starts a new one.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));

import {
  endDraft,
  publishDraft,
  saveRegulatorDraft,
  subjectIdFor,
  type RegulatorDraft,
} from '@/pages/tvet/authority-rules/authorityDraftsApi';

const answered = (status: number, data: unknown = {}) => ({ response: { status, data } });
const keys = () =>
  api.post.mock.calls.map((call) => ({
    intent: call[1].intent_id,
    header: call[2].headers['Idempotency-Key'],
  }));

const draft = (over: Partial<RegulatorDraft> = {}): RegulatorDraft => ({
  organization_id: 'school-a',
  base_version_no: 0,
  regulator_name: 'Training authority',
  jurisdiction_country: 'KE',
  effective_from: '2026-01-01',
  source_document_ref: 'Gazette notice 12',
  source_document_date: '2025-11-30',
  ...over,
});
const read = { id: 'draft-1', draft_digest: 'd'.repeat(64) };

const failures = [
  ['a 503', answered(503)],
  ['a 408', answered(408)],
  ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
  ['a coded 409', answered(409, { error: { code: 'INSTITUTION.RULE_VERSION.CONFLICT' } })],
] as const;

describe('J160 authority draft receipts (G5.2)', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.post.mockResolvedValue({ data: {} });
  });

  it.each(failures)(
    'after %s the same draft is sent with the same intent',
    async (name, failure) => {
      const content = draft({ source_document_ref: name });
      api.post.mockRejectedValueOnce(failure);
      await expect(saveRegulatorDraft('regulator-1', content)).rejects.toBe(failure);
      await saveRegulatorDraft('regulator-1', content);
      const [first, retry] = keys();
      expect(retry).toEqual(first);
      expect(first.intent).toBe(first.header);
    }
  );

  it('keeps the intent of an undone edit, and gives other content or another school its own', async () => {
    api.post.mockRejectedValue(answered(503));
    const first = draft({ source_document_ref: 'A' });
    for (const content of [
      first,
      draft({ source_document_ref: 'B' }),
      draft({ source_document_ref: 'A' }),
      draft({ source_document_ref: 'A', organization_id: 'school-b' }),
    ]) {
      await expect(saveRegulatorDraft('regulator-1', content)).rejects.toBeDefined();
    }
    const [a, b, again, elsewhere] = keys().map((k) => k.intent);
    expect(again).toBe(a);
    expect(new Set([a, b, elsewhere]).size).toBe(3);
  });

  it('starts a new intent after a success', async () => {
    await saveRegulatorDraft('regulator-1', draft({ source_document_ref: 'done' }));
    await saveRegulatorDraft('regulator-1', draft({ source_document_ref: 'done' }));
    const [first, second] = keys();
    expect(second.intent).not.toBe(first.intent);
  });

  it.each(failures)(
    'after %s a publication and an ending are repeated with their intent',
    async (name, failure) => {
      api.post.mockRejectedValueOnce(failure);
      const publish = () => publishDraft('regulator-authority', { ...read, id: name }, 'school-a');
      await expect(publish()).rejects.toBe(failure);
      await publish();
      api.post.mockRejectedValueOnce(failure);
      const end = () =>
        endDraft(
          'regulator-authority',
          { ...read, id: name },
          'school-a',
          'rejected',
          'Wrong date'
        );
      await expect(end()).rejects.toBe(failure);
      await end();
      const [p1, p2, e1, e2] = keys();
      expect(p2).toEqual(p1);
      expect(e2).toEqual(e1);
      expect(e1.intent).not.toBe(p1.intent);
    }
  );

  it('keeps the id of a new regulator for one name and school', () => {
    expect(subjectIdFor('school-a', 'Regulator', 'Alpha')).toBe(
      subjectIdFor('school-a', 'Regulator', 'Alpha')
    );
    expect(subjectIdFor('school-a', 'Regulator', 'Alpha')).not.toBe(
      subjectIdFor('school-b', 'Regulator', 'Alpha')
    );
  });
});
