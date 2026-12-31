/** PG-01-1: every publication-policy path comes from the generated operation list. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OPERATIONS } from '@brightpath/shared/api';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  draftPublicationPolicy, fetchCurrentPublicationPolicy, fetchPublicationPolicyTemplate,
  signPublicationPolicy, type PublicationPolicyBody,
} from '@/lib/api/academic-publication/policy';

const BODY: PublicationPolicyBody = {
  moderation_required: false, appeal_enabled: false, appeal_window_days: null,
  appeal_evidence_minimum: null, bulk_attendance_enabled: false, bulk_grade_draft_enabled: false,
};
const published = (name: keyof typeof API_OPERATIONS) => API_OPERATIONS[name].path.replace('/api/v1', '');

beforeEach(() => {
  api.get.mockReset().mockResolvedValue({ data: BODY });
  api.post.mockReset().mockResolvedValue({ data: {} });
});

describe('publication policy client (PG-01-1)', () => {
  it('writes no policy path by hand', () => {
    const source = readFileSync(resolve(__dirname, '../../lib/api/academic-publication/policy.ts'), 'utf8');
    expect(source).not.toContain('/academic-publication/');
  });

  it('calls the four published operations and keys both writes', async () => {
    await fetchCurrentPublicationPolicy();
    await fetchPublicationPolicyTemplate();
    await draftPublicationPolicy(BODY, 'intent-draft');
    await signPublicationPolicy('p1', 'intent-sign');
    expect(api.get.mock.calls.map((call) => call[0])).toEqual([
      published('AcademicPublicationPolicyController_current'),
      published('AcademicPublicationPolicyController_template'),
    ]);
    expect(api.post.mock.calls).toEqual([
      [published('AcademicPublicationPolicyController_draft'), BODY, { headers: { 'Idempotency-Key': 'intent-draft' } }],
      [published('AcademicPublicationPolicyController_sign').replace('{id}', 'p1'), {}, { headers: { 'Idempotency-Key': 'intent-sign' } }],
    ]);
  });
});
