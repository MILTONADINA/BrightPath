import { describe, expect, it } from 'vitest';
import type { ObligationBatchItem } from './collection-types';
import { classifyCollectionError } from './collection-errors';
import { obligationItemText } from './obligation-refusals';

describe('feature 19 refusal text', () => {
  it('FR-019.a BP-INVOICE-ISSUE-001 a learner no fee line applies to is told why no charge was issued', () => {
    const item = {
      outcome: 'refused',
      refusal_reason: 'no_applicable_fee',
    } as ObligationBatchItem;

    expect(obligationItemText(item)).toBe(
      'Not issued: no fee in this version applies to this learner.'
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
      'Issued. Already billed, not charged again: Yearly levy, Library.'
    );
    expect(obligationItemText(refused)).toBe(
      'Not issued: this learner already has this obligation. Already billed, not charged again: Yearly levy.'
    );
  });

  it('FR-019.a BP-INVOICE-ISSUE-001 an unrecorded replacement is named with what to do', () => {
    const refused = {
      outcome: 'refused',
      refusal_reason: 'unrecorded_fee_replacement',
      already_billed_lines: ['Levy revised'],
    } as ObligationBatchItem;

    expect(obligationItemText(refused)).toBe(
      'Not issued: Levy revised may replace a fee this learner was already billed. Record which fee it replaces, or publish both fees together.'
    );
  });

  it('FR-019 the server refusal sentence is shown, not a generic validation text', () => {
    const sentence =
      'Version 1 of the fee policy "Tuition" was published without its fee frequencies: publish it again and issue the new version';
    const failure = classifyCollectionError(
      {
        response: {
          status: 422,
          data: { error: { code: 'FINANCE.FEE_VERSION.UNPUBLISHED', message: sentence } },
        },
      },
      { mutation: true, online: true }
    );

    expect(failure.message).toBe(sentence);
  });
});
