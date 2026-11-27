import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { OnboardingState } from '@/lib/api/analytics';
import {
  getOnboardingDraft,
  isLocalDraftAhead,
  prepareOnboardingState,
  saveOnboardingDraft,
} from './onboarding-state-helper';

const USER = 'user-1';
const PERSONA = 'principal';

function state(overrides: Partial<OnboardingState> = {}): OnboardingState {
  return {
    id: 'onb-1',
    user_id: USER,
    tenant_id: 'tenant-1',
    persona: PERSONA,
    current_step: 1,
    total_steps: 5,
    completed_steps: [],
    skipped_steps: [],
    correlation_id: 'corr-1',
    metadata: {},
    started_at: '2026-01-01T00:00:00.000Z',
    completed_at: null,
    last_updated_at: '2026-01-01T00:00:00.000Z',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe('onboarding draft storage', () => {
  it('round-trips a saved draft per user and persona', () => {
    saveOnboardingDraft(USER, PERSONA, state({ current_step: 3 }));
    expect(getOnboardingDraft(USER, PERSONA)?.current_step).toBe(3);
    expect(getOnboardingDraft(USER, 'teacher')).toBeNull();
    expect(getOnboardingDraft('user-2', PERSONA)).toBeNull();
  });

  it('returns null for a corrupt stored draft instead of throwing', () => {
    localStorage.setItem(`onboarding_draft_${USER}_${PERSONA}`, '{not json');
    expect(getOnboardingDraft(USER, PERSONA)).toBeNull();
  });
});

describe('isLocalDraftAhead', () => {
  it('is true only when the unfinished local draft is further along than the server row', () => {
    expect(isLocalDraftAhead(state({ current_step: 1 }), state({ current_step: 4 }))).toBe(true);
    expect(isLocalDraftAhead(state({ current_step: 4 }), state({ current_step: 4 }))).toBe(false);
    expect(
      isLocalDraftAhead(state({ current_step: 1 }), state({ current_step: 4, completed_at: '2026-02-01T00:00:00.000Z' })),
    ).toBe(false);
  });
});

describe('prepareOnboardingState', () => {
  it('lets a further-along local draft win progress but keeps server identity fields', () => {
    const server = state({ current_step: 1 });
    const local = state({ current_step: 4, id: 'stale-local', tenant_id: 'tenant-local' });
    const merged = prepareOnboardingState(server, local, false);
    expect(merged.current_step).toBe(4);
    expect(merged.id).toBe('onb-1');
    expect(merged.tenant_id).toBe('tenant-1');
  });

  it('normalises step arrays to non-negative integers and drops junk entries', () => {
    const server = state({
      completed_steps: ['0', 2, 'x', -1, 1.5] as number[],
      skipped_steps: [3],
    });
    const out = prepareOnboardingState(server, null, false);
    expect(out.completed_steps).toEqual([0, 2]);
    expect(out.skipped_steps).toEqual([3]);
  });

  it('reopens a completed onboarding at step 1 only when resume is requested', () => {
    const done = state({ current_step: 5, completed_at: '2026-02-01T00:00:00.000Z' });
    expect(prepareOnboardingState(done, null, true)).toMatchObject({ current_step: 1, completed_at: null });
    expect(prepareOnboardingState(done, null, false)).toMatchObject({ current_step: 5 });
  });
});
