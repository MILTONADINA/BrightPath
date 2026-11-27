import {
  IdempotencyBinding,
  compareIdempotencyBinding,
  validateMutationBinding,
} from './identifier-binding.helper';

const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';

describe('FR-016 identifier taxonomy for mutations', () => {
  const ok = {
    catalogue_operation_id: 'attendance.session.commit',
    intent_id: U1,
    request_id: U2,
    idempotency_key: 'k-1',
  };

  it('accepts a complete mutation binding', () => {
    expect(validateMutationBinding(ok)).toEqual({ ok: true });
  });

  it('fails closed when each identifier is omitted or malformed', () => {
    expect(
      validateMutationBinding({ ...ok, catalogue_operation_id: undefined }),
    ).toEqual({
      ok: false,
      failure: 'MISSING_CATALOGUE_OPERATION_ID',
    });
    expect(validateMutationBinding({ ...ok, intent_id: 'not-a-uuid' })).toEqual(
      {
        ok: false,
        failure: 'MALFORMED_INTENT_ID',
      },
    );
    expect(validateMutationBinding({ ...ok, request_id: '' })).toEqual({
      ok: false,
      failure: 'MISSING_REQUEST_ID',
    });
    expect(validateMutationBinding({ ...ok, idempotency_key: 42 })).toEqual({
      ok: false,
      failure: 'MALFORMED_IDEMPOTENCY_KEY',
    });
  });

  it('rejects a caller-selected effect_id', () => {
    expect(validateMutationBinding({ ...ok, effect_id: 'e-1' })).toEqual({
      ok: false,
      failure: 'CLIENT_SUPPLIED_EFFECT_ID',
    });
  });

  describe('key binding', () => {
    const stored: IdempotencyBinding = {
      catalogueOperationId: 'fees.payment.initiate',
      intentId: U1,
      principalId: 'p1',
      tenantId: 't1',
      resourceScope: 'school-a',
      semanticDigest: 'sha256:abc',
    };

    it('is NEW with no stored binding and REPLAY for an identical one', () => {
      expect(compareIdempotencyBinding(null, stored)).toEqual({
        outcome: 'NEW',
      });
      expect(compareIdempotencyBinding(stored, { ...stored })).toEqual({
        outcome: 'REPLAY',
      });
    });

    it.each<keyof IdempotencyBinding>([
      'catalogueOperationId',
      'intentId',
      'principalId',
      'tenantId',
      'resourceScope',
      'semanticDigest',
    ])('conflicts when %s changes', (field) => {
      expect(
        compareIdempotencyBinding(stored, { ...stored, [field]: 'swapped' }),
      ).toEqual({
        outcome: 'CONFLICT',
        field,
      });
    });
  });
});
