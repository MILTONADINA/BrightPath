import { containsSignedAddress } from './sync-signed-address.helper';
import { admittedHandler } from './typed-operation-intake-steps.helper';
import { TypedOperationRegistry } from './typed-operation-intake.helper';
import { validateOperation } from './sync-operation-validate.helper';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { SYNC_OFFLINE_RELEASE_PROFILE } from './sync-offline-profile';

const SIGNED = [
  'https://files.example.invalid/storage/v1/object/sign/reports/a.pdf?token=abc',
  '/storage/v1/object/sign/reports/a.pdf?token=abc',
  'see https://files.example.invalid/a.pdf?X-Amz-Signature=abc for it',
  'https://files.example.invalid/a.pdf?x-goog-signature=abc',
  'https://files.example.invalid/a.pdf?part=1&signature=abc',
  'https://files.example.invalid/a.pdf?sig=abc',
  'https://files.example.invalid/a.pdf?access_token=abc',
  // The path alone marks a signed object, whatever the query is called.
  '/storage/v1/object/sign/reports/b.pdf',
];
const PLAIN = [
  'https://files.example.invalid/a.pdf',
  'https://files.example.invalid/a.pdf?page=2',
  'Signature collected from the guardian; token of thanks given.',
  'design=3 and signature=none, written without an address',
];

const RECORD_ID = '50000000-0000-4000-8000-000000000001';
const INTENT = '50000000-0000-4000-8000-000000000002';

function queued(notes: string): SyncOperationRecordDto {
  const payload = { notes };
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT,
    idempotency_key: 'signed-address-0001',
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      RECORD_ID,
      payload,
    ),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload,
  };
}

const listed = {
  ...SYNC_OFFLINE_RELEASE_PROFILE,
  operations: ['attendance_records.upsert'],
};

describe('FR-033 no signed file address in a queued record', () => {
  it.each(SIGNED)('recognises %s, at any depth', (value) => {
    expect(containsSignedAddress({ a: [{ b: value }] })).toBe(true);
  });

  it.each(PLAIN)('leaves %s alone', (value) => {
    expect(containsSignedAddress({ a: value, n: 1, z: null })).toBe(false);
  });

  it('the typed intake refuses it as a credential before the allowlist', () => {
    const intent = INTENT;
    const attempt = () =>
      admittedHandler(new TypedOperationRegistry(), {
        intent_id: intent,
        catalogue_operation_id: 'sample.operation',
        idempotency_key: `sample.operation:${intent}`,
        authored_version: '1',
        base_version: null,
        dependency_versions: {},
        payload: { note: SIGNED[0] },
        state: 'pending',
        recovery: 'RETRY_SAME_INTENT',
      });
    expect(attempt).toThrow(
      expect.objectContaining({
        details: { refusals: ['CREDENTIAL_IN_PAYLOAD'] },
      }),
    );
  });

  it('a queued sync operation is refused before any read or write', () => {
    expect(() => validateOperation(queued(SIGNED[0]), listed, {})).toThrow(
      'signed file address',
    );
  });
});
