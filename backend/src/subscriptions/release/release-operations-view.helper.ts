import {
  ACTIVE_RELEASE_PROFILE,
  RELEASE_OPERATION_CATALOGUE,
  admitOperation,
} from './release-operation-catalogue';

/** Paged (<= 100) projection of the catalogue against the active profile. */
export function listReleaseOperations(limit: number, after: number) {
  const take = Math.min(Math.max(limit, 1), 100);
  const rows = RELEASE_OPERATION_CATALOGUE.slice(after, after + take).map(
    (b) => {
      const decision = admitOperation(
        b.catalogue_operation_id,
        ACTIVE_RELEASE_PROFILE,
      );
      return {
        catalogue_operation_id: b.catalogue_operation_id,
        group: b.group,
        requirement_id: b.requirement_id,
        acceptance_id: b.acceptance_id,
        method: b.method,
        path: b.path,
        enabled: decision.admitted,
        refusals: decision.refusals,
      };
    },
  );
  const next = after + take;
  return {
    profile_id: ACTIVE_RELEASE_PROFILE.profile_id,
    data: rows,
    next_cursor: next < RELEASE_OPERATION_CATALOGUE.length ? next : null,
  };
}
