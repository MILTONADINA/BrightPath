import { BadRequestException } from '@nestjs/common';
import { bindWithdrawIntentToKey } from './enrollment-withdraw-intent.helper';

// FR-009 / FR-003 (feature-22): a single withdrawal's body intent_id is bound to
// the Idempotency-Key header. A sent header must carry the same intent id; a
// mismatched key is refused before any row is touched.

const INTENT = '00000000-0000-4000-8000-0000000000bb';
const OTHER = '00000000-0000-4000-8000-0000000000cc';

const req = (headers: Record<string, string | string[]>) =>
  ({ headers }) as never;

describe('bindWithdrawIntentToKey (FR-009 / FR-003)', () => {
  it('admits a withdrawal that sends no Idempotency-Key header', () => {
    expect(() => bindWithdrawIntentToKey(req({}), INTENT)).not.toThrow();
  });

  it('admits a header that carries the same intent id', () => {
    expect(() =>
      bindWithdrawIntentToKey(req({ 'idempotency-key': INTENT }), INTENT),
    ).not.toThrow();
  });

  it('compares the header case-insensitively', () => {
    expect(() =>
      bindWithdrawIntentToKey(
        req({ 'idempotency-key': INTENT.toUpperCase() }),
        INTENT,
      ),
    ).not.toThrow();
  });

  it('refuses a header that carries a different key', () => {
    expect(() =>
      bindWithdrawIntentToKey(req({ 'idempotency-key': OTHER }), INTENT),
    ).toThrow(BadRequestException);
  });

  it('applies the same binding to the legacy X-Idempotency-Key header', () => {
    expect(() =>
      bindWithdrawIntentToKey(req({ 'x-idempotency-key': OTHER }), INTENT),
    ).toThrow('Idempotency-Key must equal intent_id');
  });

  it('reads the first value when the header is repeated', () => {
    expect(() =>
      bindWithdrawIntentToKey(
        req({ 'idempotency-key': [INTENT, OTHER] }),
        INTENT,
      ),
    ).not.toThrow();
  });
});
