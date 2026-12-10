/**
 * ADR-007 §3: the catalogue maps each id to a "profile-scope kind,
 * authentication class" — two separate facts. This file owns the
 * authentication-class half; `ScopeKind` in release-operation-catalogue.helper
 * owns the profile-scope half, and neither is derived from the other.
 *
 * Vocabulary (ADR-007 §7): "public, pre-authenticated, user, machine,
 * provider-callback, control-plane and reconciliation classes", where
 * "`PRE_PRINCIPAL` is a first-class authentication class inside `PUBLICATION`
 * scope". The pre-authenticated class is spelled `PRE_PRINCIPAL`.
 *
 * Membership of `PRE_PRINCIPAL` is closed by id: "This ADR admits exactly three
 * operations as `PRE_PRINCIPAL` ... No other operation is `PRE_PRINCIPAL` until
 * an amendment of this ADR names its id; a catalogue `scope_kind` of
 * `PRE_PRINCIPAL`, an operation class, a route prefix or a decorator never
 * makes an operation `PRE_PRINCIPAL` on its own."
 *
 * Pure functions; the closed list comes from the one measured data leaf.
 */
import { PRE_PRINCIPAL_CATALOGUE_IDS } from './release-pre-principal-ids';
import { AMENDMENT3_SETUP } from './release-amendment3-ids';
import type {
  CatalogueEntry,
  CatalogueFinding,
} from './release-operation-catalogue.helper';

export const AUTHENTICATION_CLASSES = [
  'PUBLIC',
  'PRE_PRINCIPAL',
  'USER',
  'MACHINE',
  'PROVIDER_CALLBACK',
  'CONTROL_PLANE',
  'RECONCILIATION',
] as const;
export type AuthenticationClass = (typeof AUTHENTICATION_CLASSES)[number];

/** ADR-007 §7: sign-in, refresh and revoke; no other id until an amendment. */
export const PRE_PRINCIPAL_OPERATION_IDS: readonly string[] =
  PRE_PRINCIPAL_CATALOGUE_IDS;

function isAuthenticationClass(value: unknown): value is AuthenticationClass {
  return (
    typeof value === 'string' &&
    (AUTHENTICATION_CLASSES as readonly string[]).includes(value)
  );
}

/**
 * Per-entry rules for a declared class: a known value; `PRE_PRINCIPAL` only on
 * the closed id list and only inside `PUBLICATION` scope; a listed id never
 * declares another class.
 */
export function authenticationClassEntryFindings(
  entry: CatalogueEntry,
): CatalogueFinding[] {
  const declared: unknown = entry.authentication_class;
  if (declared === undefined) return [];
  const id = entry.catalogue_operation_id;
  if (!isAuthenticationClass(declared))
    return [
      {
        defect: 'AUTHENTICATION_CLASS_INVALID',
        subject: id,
        detail: typeof declared === 'string' ? declared : typeof declared,
      },
    ];
  const listed = PRE_PRINCIPAL_OPERATION_IDS.includes(id) ||
    id === AMENDMENT3_SETUP.catalogue_operation_id;
  if (declared === 'PRE_PRINCIPAL' && !listed)
    return [
      {
        defect: 'AUTHENTICATION_CLASS_INVALID',
        subject: id,
        detail: 'PRE_PRINCIPAL:not-admitted-by-id',
      },
    ];
  if (declared === 'PRE_PRINCIPAL' && entry.scope_kind !== 'PUBLICATION')
    return [
      {
        defect: 'AUTHENTICATION_CLASS_INVALID',
        subject: id,
        detail: `PRE_PRINCIPAL:scope:${entry.scope_kind}`,
      },
    ];
  if (listed && declared !== 'PRE_PRINCIPAL')
    return [
      {
        defect: 'AUTHENTICATION_CLASS_INVALID',
        subject: id,
        detail: `listed-id:${declared}`,
      },
    ];
  return [];
}

/**
 * Catalogue-level completeness ("Missing ... metadata fails the production
 * build and startup", ADR-007 §3): every entry of the release catalogue
 * declares its authentication class.
 */
export function authenticationClassFindings(
  entries: readonly CatalogueEntry[],
): CatalogueFinding[] {
  return entries
    .filter((entry) => entry.authentication_class === undefined)
    .map((entry) => ({
      defect: 'AUTHENTICATION_CLASS_MISSING' as const,
      subject: entry.catalogue_operation_id,
    }));
}
