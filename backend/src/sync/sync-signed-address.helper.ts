/**
 * FR-033 (feature 57): a signed file address is a short-lived bearer credential.
 * A queued operation record that carries one is refused, so it is never kept for
 * replay or inside a conflict record.
 */
const SIGNED_OBJECT_PATH = /\/object\/sign\//i;
const CREDENTIAL_QUERY =
  /\/[^\s?#]*\?(?:[^\s#]*&)?(?:token|access_token|sig|signature|x-amz-signature|x-goog-signature)=/i;

export function containsSignedAddress(value: unknown): boolean {
  if (typeof value === 'string') {
    return SIGNED_OBJECT_PATH.test(value) || CREDENTIAL_QUERY.test(value);
  }
  if (value === null || typeof value !== 'object') return false;
  return Object.values(value).some(containsSignedAddress);
}
