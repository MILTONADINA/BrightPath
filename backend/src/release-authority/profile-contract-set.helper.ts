import { profileDeclarationFindings } from './profile-evidence-admission.helper';
import { profilePolicyDeclarationFindings } from './profile-policy-admission.helper';
import {
  canonicalJson,
  isDigest,
  isPlainObject,
  isStringArray,
} from './release-authority-canonical.helper';
import type {
  ProfileAdmissionContract,
  TaggedProfileScope,
} from './release-authority.types';

export const PROFILE_CONTRACT_SET_SCHEMA =
  'brightpath.profile-admission-contract-set.v1';
export interface ProfileAdmissionContractSet {
  schema: typeof PROFILE_CONTRACT_SET_SCHEMA;
  contracts: ProfileAdmissionContract[];
}
export type InstalledProfileContract =
  ProfileAdmissionContract | ProfileAdmissionContractSet;

export function isContractSet(
  value: InstalledProfileContract,
): value is ProfileAdmissionContractSet {
  return 'schema' in value;
}

/** INV-SEC-265: complete contracts, unique exact scopes, no extension fields. */
export function isInstalledProfileContract(
  value: unknown,
): value is InstalledProfileContract {
  if (!isPlainObject(value)) return false;
  if (!('schema' in value) && !('contracts' in value))
    return isProfileContract(value);
  if (
    Object.keys(value).length !== 2 ||
    value.schema !== PROFILE_CONTRACT_SET_SCHEMA ||
    !Array.isArray(value.contracts) ||
    value.contracts.length === 0 ||
    !value.contracts.every(isProfileContract)
  )
    return false;
  const scopes = value.contracts.map((c) => canonicalJson(c.scope));
  return new Set(scopes).size === scopes.length;
}

/** Single-object behavior is unchanged; sets never merge or fall back. */
export function selectProfileContract(
  installed: InstalledProfileContract | undefined,
  scope: TaggedProfileScope,
): ProfileAdmissionContract | undefined {
  if (!installed || !isContractSet(installed)) return installed;
  return installed.contracts.find(
    (c) => canonicalJson(c.scope) === canonicalJson(scope),
  );
}

export function isProfileContract(
  value: unknown,
): value is ProfileAdmissionContract {
  if (
    !isPlainObject(value) ||
    !isDigest(value.artifact_manifest_digest) ||
    !isDigest(value.catalogue_digest)
  )
    return false;
  const declaration = { ...value, evidence_bindings: value.bindings };
  return (
    profileDeclarationFindings(declaration).length === 0 &&
    profilePolicyDeclarationFindings(declaration).length === 0 &&
    isPlainObject(value.operation_scope_kinds) &&
    Object.values(value.operation_scope_kinds).every(
      (kind) =>
        kind === 'PUBLICATION' || kind === 'TENANT' || kind === 'SCHOOL',
    ) &&
    isPlainObject(value.operation_dependencies) &&
    Object.values(value.operation_dependencies).every(isStringArray) &&
    isPlainObject(value.evidence) &&
    Object.entries(value.evidence).every(
      ([digest, interval]) =>
        isDigest(digest) &&
        isPlainObject(interval) &&
        typeof interval.effective_from === 'string' &&
        typeof interval.effective_to === 'string' &&
        Number.isFinite(Date.parse(interval.effective_from)) &&
        Date.parse(interval.effective_to) > Date.parse(interval.effective_from),
    )
  );
}
