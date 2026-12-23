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

  it('FR-019.a BP-INVOICE-ISSUE-001 a fee already billed for the year is shown beside the result, issued or not', () => {
    const issued = {
      outcome: 'issued',
      already_billed_lines: ['Yearly levy', 'Library'],
    } as ObligationBatchItem;
    const refused = {
      outcome: 'refused',
      refusal_reason: 'existing_obligation',
      already_billed_lines: ['Yearly levy'],
    } as ObligationBatchItem;

    expect(obligationItemText(issued)).toBe(
      'Issued. Already billed, not charged again: Yearly levy, Library.',
    );
    expect(obligationItemText(refused)).toBe(
      'Not issued: this learner already has this obligation. Already billed, not charged again: Yearly levy.',
    );
  });
});
