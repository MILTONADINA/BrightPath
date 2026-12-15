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
  contracts: SetProfileContract[];
}
type KindScope = { kind: 'SCHOOL' } | { kind: 'TENANT' };
type SetProfileContract = Omit<ProfileAdmissionContract, 'scope'> & {
  scope: TaggedProfileScope | KindScope;
};
export type InstalledProfileContract =
  ProfileAdmissionContract | ProfileAdmissionContractSet;

export function isContractSet(
  value: InstalledProfileContract,
): value is ProfileAdmissionContractSet {
  return 'schema' in value;
}

/** INV-SEC-265: PUBLICATION exact; SCHOOL/TENANT by kind, one per kind. */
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
    !value.contracts.every(isSetProfileContract)
  )
    return false;
  const scopes = value.contracts.map((c) => c.scope.kind);
  return new Set(scopes).size === scopes.length;
}

/** Single-object behavior is unchanged; sets never merge or fall back. */
export function selectProfileContract(
  installed: InstalledProfileContract | undefined,
  scope: TaggedProfileScope,
): ProfileAdmissionContract | undefined {
  if (!installed || !isContractSet(installed)) return installed;
  const selected = installed.contracts.find(
    (c) =>
      c.scope.kind === scope.kind &&
      (scope.kind !== 'PUBLICATION' ||
        canonicalJson(c.scope) === canonicalJson(scope)),
  );
  // Project a kind contract onto the candidate's signed scope. Single-object
  // contracts never take this path and retain their exact-scope comparison.
  return selected ? { ...selected, scope } : undefined;
}

function isSetProfileContract(value: unknown): value is SetProfileContract {
  if (!isPlainObject(value) || !isPlainObject(value.scope)) return false;
  if (value.scope.kind === 'PUBLICATION') return isProfileContract(value);
  if (Object.keys(value.scope).length !== 1) return false;
  if (value.scope.kind !== 'SCHOOL' && value.scope.kind !== 'TENANT')
    return false;
  // Validate the complete unchanged declaration with a structurally valid scope;
  // no identifier from this validation projection is installed or authorized.
  return isProfileContract({
    ...value,
    scope:
      value.scope.kind === 'SCHOOL'
        ? {
            kind: 'SCHOOL',
            tenant_id: 'validation',
            leaf_school_id: 'validation',
          }
        : { kind: 'TENANT', tenant_id: 'validation' },
  });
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
