/**
 * BP-LEARNER-ONBOARD-001 client contract (LB-06-F01 Path 1). The portal sends exactly the
 * fields of backend/src/learner-onboard/dto/learner-onboard.dto.ts (LearnerOnboardDto,
 * forbidNonWhitelisted): mode, learner_number, first_name, middle_name?, last_name,
 * cohort_version_id, effective_from, intent_id?. Date of birth and sex are refused by
 * the backend, so the client must never send them, even when a caller still carries them.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import { onboardLearner } from '@/lib/api/learner-onboard';

const INTENT = '44444444-4444-4444-8444-444444444444';
const COHORT = '22222222-2222-4222-8222-222222222222';

const VALIDATE_KEYS = [
  'cohort_version_id',
  'effective_from',
  'first_name',
  'last_name',
  'learner_number',
  'middle_name',
  'mode',
];
const COMMIT_KEYS = [...VALIDATE_KEYS, 'intent_id'].sort();

// A caller that still carries the retired fields (date_of_birth, gender) must not leak them.
const withRetiredFields = {
  learner_number: 'ADM-1',
  first_name: 'Amina',
  middle_name: 'Ann',
  last_name: 'Otieno',
  cohort_version_id: COHORT,
  effective_from: '2027-01-11',
  date_of_birth: '2015-03-15',
  gender: 'female',
};

describe('BP-LEARNER-ONBOARD-001 client payload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    http.post.mockResolvedValue({ data: { mode: 'validate', outcome: 'VALID', learner_action: 'CREATE', learner_id: null } });
  });

  it('sends exactly the backend field set on validate and on commit, never date_of_birth or gender', async () => {
    await onboardLearner('org-1', { ...withRetiredFields, mode: 'validate' });
    await onboardLearner('org-1', { ...withRetiredFields, mode: 'commit', intent_id: INTENT });

    const [validatePath, validateBody, validateConfig] = http.post.mock.calls[0];
    expect(validatePath).toBe('/schools/org-1/learner-onboarding');
    expect(Object.keys(validateBody).sort()).toEqual(VALIDATE_KEYS);
    expect(validateConfig).toEqual({ headers: undefined });

    const [, commitBody, commitConfig] = http.post.mock.calls[1];
    expect(Object.keys(commitBody).sort()).toEqual(COMMIT_KEYS);
    expect(commitBody.intent_id).toBe(INTENT);
    expect(commitConfig).toEqual({ headers: { 'Idempotency-Key': INTENT } });
  });
});
