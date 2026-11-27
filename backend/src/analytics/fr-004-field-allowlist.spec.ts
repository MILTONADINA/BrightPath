import { InternalServerErrorException } from '@nestjs/common';
import {
  AnalyticsFieldDenialCounter,
  collectAllowlistedFields,
  planWithdrawalPurge,
} from './lms-analytics-policy-guard.helper';
import {
  ANALYTICS_FIELD_DENIED,
  INDICATOR_VALUE_ALLOWLIST,
} from './lms-analytics-recognition.helper';

/**
 * FR-004 (feature 63): collection is an allowlist; a denied field is counted as
 * analytics_field_denied; withdrawal stops collection and purges copies.
 */
describe('FR-004 field allowlist and withdrawal', () => {
  it('keeps allowlisted fields and counts every denied field', () => {
    const counter = new AnalyticsFieldDenialCounter();
    const kept = collectAllowlistedFields(
      'participation.indicators',
      {
        definitionId: 'def-1',
        value: 3,
        messageText: 'hello',
        forumPostCount: 12,
      },
      INDICATOR_VALUE_ALLOWLIST,
      { withdrawn: false },
      counter,
    );
    expect(kept).toEqual({ definitionId: 'def-1', value: 3 });
    expect(counter.countFor('participation.indicators')).toBe(2);
    expect(ANALYTICS_FIELD_DENIED).toBe('analytics_field_denied');
  });

  it('denies forbidden quality fields even when the allowlist names them', () => {
    const counter = new AnalyticsFieldDenialCounter();
    const kept = collectAllowlistedFields(
      'participation.indicators',
      { value: 1, quality: 0.8 },
      [...INDICATOR_VALUE_ALLOWLIST, 'quality'],
      { withdrawn: false },
      counter,
    );
    expect(kept).toEqual({ value: 1 });
    expect(counter.total()).toBe(1);
  });

  it('keeps nothing once collection is withdrawn and does not count it as denial', () => {
    const counter = new AnalyticsFieldDenialCounter();
    const kept = collectAllowlistedFields(
      'participation.indicators',
      { definitionId: 'def-1', value: 3 },
      INDICATOR_VALUE_ALLOWLIST,
      { withdrawn: true },
      counter,
    );
    expect(kept).toEqual({});
    expect(counter.total()).toBe(0);
  });

  it('plans a stop and purge step for every affected projection with its CTO-decided action', () => {
    const plan = planWithdrawalPurge([
      'participation_indicator_values',
      'recognition_awards',
    ]);
    expect(plan).toEqual([
      { projection: 'participation_indicator_values', action: 'DELETE' },
      { projection: 'recognition_awards', action: 'RECONCILE' },
    ]);
  });

  it('refuses a purge plan for an unregistered projection (no invented retention default)', () => {
    expect(() => planWithdrawalPurge(['unregistered_projection'])).toThrow(
      InternalServerErrorException,
    );
  });
});
