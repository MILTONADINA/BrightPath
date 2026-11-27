/**
 * Feature 80 FR-006 (BP-BLUEPRINT-0425-001): search over an encrypted data
 * class goes through this guard or not at all.
 *
 * The data class's DataClassEncryptionPolicy is mapped to a SearchPolicy and
 * decided by decideEncryptedSearch. Any DENY (unknown class, no blind-index
 * design, mode outside the policy) raises SECURITY_ENCRYPTED_SEARCH_REFUSED
 * (422) with a fixed message and no details: no plaintext, field name, data
 * class or reason leaves the backend. On ALLOW the caller receives the
 * blind-index value computed under the BLIND_INDEX keyring, so a query
 * compares indexes and never plaintext or ciphertext.
 *
 * Only EQUALITY is ever answered: blindIndex is an equality HMAC, and no
 * prefix/substring/range index design exists. A policy that lists another
 * mode is still refused here (deny by default; open question FR-006-PREFIX).
 *
 * Pure apart from the HMAC: no I/O, no process.env, no logging.
 */
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  decideEncryptedSearch,
  type SearchMode,
  type SearchPolicy,
} from './graph-security-keys-supply-chain-policy-helper';
import {
  policyFor,
  type DataClassEncryptionPolicy,
} from './data-class-encryption-policy';
import { blindIndex, type FieldKeyring } from './field-envelope.helper';

/** Modes this backend can answer with an index today. */
const INDEXABLE_MODES: readonly SearchMode[] = Object.freeze(['EQUALITY']);

export type EncryptionPolicyResolver = (
  dataClass: string,
) => DataClassEncryptionPolicy | undefined;

/** Map a registry policy to the SearchPolicy decideEncryptedSearch reads. */
export function searchPolicyOf(
  policy: DataClassEncryptionPolicy | undefined,
): SearchPolicy | undefined {
  if (!policy) return undefined;
  return {
    data_class: policy.data_class,
    blind_index: policy.searchable
      ? { key_purpose: 'BLIND_INDEX', modes: [...policy.searchable.modes] }
      : null,
  };
}

/** The one refusal: identical for every reason so nothing leaks. */
export function encryptedSearchRefused(): DomainException {
  return new DomainException(
    ErrorCode.SECURITY_ENCRYPTED_SEARCH_REFUSED,
    'Search over this field is not permitted.',
  );
}

/** Throws the refusal unless the class's policy admits `mode`. */
export function assertEncryptedSearchAllowed(
  dataClass: string,
  mode: SearchMode,
  resolve: EncryptionPolicyResolver = policyFor,
): void {
  const decision = decideEncryptedSearch(
    searchPolicyOf(resolve(dataClass)),
    mode,
  );
  if (decision.kind !== 'ALLOW') throw encryptedSearchRefused();
  if (!INDEXABLE_MODES.includes(mode)) throw encryptedSearchRefused();
}

export interface EncryptedSearchInput {
  dataClass: string;
  mode: SearchMode;
  /** Caller-normalised search term; never logged or echoed. */
  normalised: string;
  /** The BLIND_INDEX keyring; any other purpose is refused. */
  keyring: FieldKeyring | null | undefined;
}

/**
 * The value to compare against a stored blind-index column. The decision is
 * taken before the keyring is touched; a missing or wrong-purpose keyring is
 * the same refusal, never blindIndex's plain Error.
 */
export function encryptedSearchIndex(
  input: EncryptedSearchInput,
  resolve: EncryptionPolicyResolver = policyFor,
): string {
  assertEncryptedSearchAllowed(input.dataClass, input.mode, resolve);
  if (!input.keyring || input.keyring.purpose !== 'BLIND_INDEX')
    throw encryptedSearchRefused();
  if (typeof input.normalised !== 'string' || input.normalised.length === 0)
    throw encryptedSearchRefused();
  return blindIndex(input.keyring, input.dataClass, input.normalised);
}
