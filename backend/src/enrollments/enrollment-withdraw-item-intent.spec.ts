import {
  WITHDRAW_ITEM_INTENT_NAMESPACE,
  withdrawItemIntentId,
} from './enrollment-withdraw-item-intent';

// FR-010 (feature-22): each learner in a withdrawal batch keeps a stable item
// intent id, a UUID v5 over the batch intent and the enrolment id.

const BATCH = '00000000-0000-4000-8000-0000000000bb';
const ENR = '00000000-0000-4000-8000-0000000000aa';
const OTHER = '00000000-0000-4000-8000-0000000000cc';
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('withdrawItemIntentId (FR-010)', () => {
  it('derives a UUID v5 from the batch intent and the enrolment id', () => {
    expect(withdrawItemIntentId(BATCH, ENR)).toMatch(UUID_RE);
  });

  it('is identical for the same batch and enrolment (replay-stable)', () => {
    expect(withdrawItemIntentId(BATCH, ENR)).toBe(
      withdrawItemIntentId(BATCH, ENR),
    );
  });

  it('gives each enrolment its own id under the same batch', () => {
    expect(withdrawItemIntentId(BATCH, ENR)).not.toBe(
      withdrawItemIntentId(BATCH, OTHER),
    );
  });

  it('gives a different batch a different id for the same enrolment', () => {
    expect(withdrawItemIntentId(BATCH, ENR)).not.toBe(
      withdrawItemIntentId(OTHER, ENR),
    );
  });

  it('does not depend on the letter case of the ids', () => {
    expect(withdrawItemIntentId(BATCH.toUpperCase(), ENR.toUpperCase())).toBe(
      withdrawItemIntentId(BATCH, ENR),
    );
  });

  it('keeps the namespace as a fixed enrolment-module constant', () => {
    expect(WITHDRAW_ITEM_INTENT_NAMESPACE).toBe(
      '3b1f6c2e-8d4a-4f7b-9c1e-5a2d7e9f0b13',
    );
  });
});
