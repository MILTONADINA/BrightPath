import { describe, expect, it } from 'vitest';
import {
  kcpeProgressActionLabel,
  nextKCPEProgressStatus,
} from '@/pages/primary/kcpe-progress-view';

describe('KCPE progress actions', () => {
  it('starts an untouched module before it can be completed', () => {
    expect(nextKCPEProgressStatus('not_started')).toBe('in_progress');
    expect(kcpeProgressActionLabel('not_started')).toBe('Start');
    expect(nextKCPEProgressStatus('in_progress')).toBe('completed');
    expect(kcpeProgressActionLabel('in_progress')).toBe('Mark complete');
    expect(nextKCPEProgressStatus('completed')).toBeNull();
  });
});
