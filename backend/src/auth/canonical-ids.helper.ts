/**
 * feature-30 FR-034. The database compares a uuid whatever its letter case; a
 * comparison, a digest or an advisory lock key in code does not. Every grant
 * writer brings each tenant, school and person id to its one spelling here, at
 * its boundary, and compares only that. These are the only places an id of
 * those kinds is respelled. Nothing is validated: the callers do that.
 */
export function canonicalTenantId(id: string): string {
  return id.toLowerCase();
}

export function canonicalSchoolId(id: string): string {
  return id.toLowerCase();
}

export function canonicalPersonId(id: string): string {
  return id.toLowerCase();
}

/** A grant, nomination or intent id: no tenant, school or person. */
export function canonicalRecordId(id: string): string {
  return id.toLowerCase();
}

/** The caller of a writer, in the one spelling. */
export function canonicalActor<
  T extends { tenantId: string; principalId: string },
>(actor: T): T {
  return {
    ...actor,
    tenantId: canonicalTenantId(actor.tenantId),
    principalId: canonicalPersonId(actor.principalId),
  };
}
