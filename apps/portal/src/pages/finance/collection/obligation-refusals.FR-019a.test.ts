import { describe, expect, it } from 'vitest';
import type { ObligationBatchItem } from './collection-types';
import { obligationItemText } from './obligation-refusals';

describe('feature 19 refusal text', () => {
  it('FR-019.a BP-INVOICE-ISSUE-001 a learner no fee line applies to is told why no charge was issued', () => {
    const item = {
      outcome: 'refused',
      refusal_reason: 'no_applicable_fee',
    } as ObligationBatchItem;

    expect(obligationItemText(item)).toBe(
      'Not issued: no fee in this version applies to this learner.',
    );
  });
});
