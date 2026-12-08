/** SEC-028: sibling emitters inspected in the auth-family sweep. */
import { registryEntryFor } from './error-contract.registry';
import { errorContractFields } from '../filters/error-envelope.helper';
import { callbackRejectionException } from '../../auth/auth-hook-callback-contract.helper';
import { filterException } from '../filters/error-envelope.fixture';

const CODES = [
  'AUTH.CALLBACK.NOT_PUBLISHED',
  'AUTH.CALLBACK.UNAUTHENTICATED',
  'AUTH.CALLBACK.INPUT_INVALID',
  'AUTH.CALLBACK.CORRELATION_MISSING',
  'AUTH.CALLBACK.IDEMPOTENCY_MISSING',
  'AUTH.CALLBACK.STALE',
  'ACCESS.OPERATION.UNKNOWN',
  'ACCESS.OPERATION.NOT_DELEGABLE',
  'ACCESS.EXIT.NOT_FOUND',
  'ACCESS.GRANT.STALE_GRANTOR',
  'ACCESS.GRANT.NOT_NARROWER',
  'SECURITY.KEY_VERSION.UNAVAILABLE',
  'SECURITY.ROTATION.SELF_APPROVAL',
  'SECURITY.ROTATION.EXPIRED',
  'SECURITY.CAPABILITY.DENIED',
  'SECURITY.STEP_UP.REQUIRED',
  'SECURITY.EVIDENCE.MISSING',
  'APPLICATION.FIELD.PROTECTED',
  'AUTH.IDENTITY.LINK_CONFLICT',
  'AUTH.IDENTITY.LAST_FACTOR',
];

it('SEC-028 generic upload-size refusals bind to the existing 413 payload registration', () => {
  const entry = registryEntryFor('PAYLOAD_TOO_LARGE');
  expect(entry).not.toBeNull();
  expect(entry?.status).toBe(413);
  expect(entry?.message_key).toBe('error.security.payload_too_large');
  expect(entry).toBe(registryEntryFor('SECURITY.PAYLOAD.TOO_LARGE'));
  expect(entry).toMatchObject({
    retryability: 'after_user_action',
    reconciliation: 'none',
    client_transition: 'show_field_errors',
  });
});

it.each(CODES)(
  'SEC-028 auth sibling %s has an explicit fail-safe registry binding',
  (code) => {
    const entry = registryEntryFor(code);
    expect(entry).not.toBeNull();
    const details = code.startsWith('AUTH.CALLBACK.')
      ? [
          'rejection',
          'publicFallback',
          ...(code.endsWith('INPUT_INVALID') ? ['fields'] : []),
        ]
      : [];
    expect(entry?.details).toEqual(details);
    expect(
      errorContractFields(code, entry?.status ?? 500, 'sibling-request-id'),
    ).toMatchObject({
      registered: true,
      message_key: `error.${code.toLowerCase()}`,
      retryability: 'never',
      reconciliation: 'read_status_by_intent',
      client_transition: 'unavailable',
    });
  },
);

it('SEC-028 callback registration retains rejection metadata and invalid field names', () => {
  const emitted = filterException(
    callbackRejectionException('CALLBACK_INPUT_INVALID', ['subject']),
  );
  expect(emitted.body.error.details).toEqual({
    rejection: 'CALLBACK_INPUT_INVALID',
    publicFallback: false,
    fields: ['subject'],
  });
});
