import { validateReadBinding } from './identifier-binding.helper';

const U = '33333333-3333-4333-8333-333333333333';

describe('FR-018 reads carry catalogue_operation_id and request_id only', () => {
  const ok = { catalogue_operation_id: 'events.feed.read', request_id: U };

  it('accepts a well-formed read binding', () => {
    expect(validateReadBinding(ok)).toEqual({ ok: true });
  });

  it('fails closed on a missing or malformed catalogue id or request id', () => {
    expect(validateReadBinding({ request_id: U }).ok).toBe(false);
    expect(
      validateReadBinding({ ...ok, catalogue_operation_id: 'bad id!' }),
    ).toEqual({
      ok: false,
      failure: 'MALFORMED_CATALOGUE_OPERATION_ID',
    });
    expect(validateReadBinding({ ...ok, request_id: 'r1' })).toEqual({
      ok: false,
      failure: 'MALFORMED_REQUEST_ID',
    });
  });

  it.each(['intent_id', 'idempotency_key', 'effect_id'])(
    'refuses a read that invents %s',
    (field) => {
      expect(validateReadBinding({ ...ok, [field]: 'x' })).toEqual({
        ok: false,
        failure: 'READ_CARRIES_MUTATION_IDENTIFIER',
      });
    },
  );
});
