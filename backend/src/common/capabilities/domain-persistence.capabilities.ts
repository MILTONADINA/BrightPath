import { APP_ROLES, type AppRole } from '../../auth/app-roles';

/**
 * BPA-DOMAIN-PERSISTENCE (feature 14) capability vocabulary.
 *
 * Each lifecycle operation names the capability that authorises it (API
 * Requirements table). The grant table is the only place a role is mapped to a
 * capability; it is deny-by-default (an unknown capability or one with no
 * entry grants nothing) and OWNER-GRANT-001 (the role-to-capability catalogue)
 * is still undecided, so every entry is a narrow STAND-IN the owner decision
 * may replace without touching a route.
 *
 * Provision, archive and restore are platform-operator control-plane
 * operations; ordinary tenant roles never hold them (Data Ownership table).
 * `settings.config.write` stays EMPTY: the tenant configuration key registry
 * is undecided, so no role may write an override yet.
 */
export const DOMAIN_PERSISTENCE_CAPABILITIES = [
  'tenant.provision',
  'tenant.archive',
  'tenant.restore',
  'settings.config.read',
  'settings.config.write',
  'enrolment.withdraw',
  'enrolment.exit.correct',
  'enrolment.read',
] as const;
export type DomainPersistenceCapability =
  (typeof DOMAIN_PERSISTENCE_CAPABILITIES)[number];

const R = APP_ROLES;
const OPERATORS: readonly AppRole[] = [R.PLATFORM_ADMIN];
const SCHOOL_ADMINS: readonly AppRole[] = [R.ADMIN, R.SCHOOL_ADMIN];

export const DOMAIN_PERSISTENCE_CAPABILITY_GRANTS: Readonly<
  Record<DomainPersistenceCapability, readonly AppRole[]>
> = {
  'tenant.provision': OPERATORS,
  'tenant.archive': OPERATORS,
  'tenant.restore': OPERATORS,
  'settings.config.read': SCHOOL_ADMINS,
  'settings.config.write': [],
  'enrolment.withdraw': SCHOOL_ADMINS,
  // Correction route/table/authority are unspecified (feature 14, BLUEPRINT):
  // no role holds it until the owner decides (OWNER-GRANT-001).
  'enrolment.exit.correct': [],
  'enrolment.read': SCHOOL_ADMINS,
};

/** Roles granted a capability; an unknown capability yields no role (deny). */
export function rolesForDomainPersistenceCapability(
  capability: string,
): readonly AppRole[] {
  return (
    (DOMAIN_PERSISTENCE_CAPABILITY_GRANTS as Record<string, readonly AppRole[]>)[
      capability
    ] ?? []
  );
}
