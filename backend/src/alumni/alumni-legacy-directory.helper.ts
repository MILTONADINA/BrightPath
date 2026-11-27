import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniListQuery } from './alumni-list.helper';

/**
 * Feature 45 FR-001 / FR-002 / US-45.1 (API Requirements): the legacy
 * `GET /alumni` list/search is deprecated for directory use and re-pointed to
 * the directory operation (`GET /alumni/directory`, capability
 * `alumni.directory.search`, release operation ALUMNI_DIRECTORY_SEARCH).
 *
 * The legacy route is role-gated (ADMIN/PRINCIPAL/TEACHER) and its free-text
 * `search` runs over the whole alumni record, so a role name would act as a
 * universal directory audience — FR-002 forbids exactly that. Directory-style
 * use of the legacy route therefore answers the single registered
 * disabled-operation response (404 RELEASE.OPERATION.DISABLED, the same
 * DomainException AlumniDmOperationGuard raises) before any domain read.
 *
 * The answer is identical for every term (empty, whitespace, a name, an email,
 * a match or a non-match), so the legacy path cannot be used as an oracle.
 *
 * Plain record-management listing (no discovery term; optional graduationYear
 * cohort filter, keyset `limit`/`after`) keeps its tenant + school predicates
 * and is unchanged; whether a graduation-year cohort filter on the staff
 * record list is itself "directory use" is recorded as an open question (s45).
 */
export const LEGACY_ALUMNI_DIRECTORY_QUERY_KEYS = ['search'] as const;

export type LegacyAlumniDirectoryQueryKey =
  (typeof LEGACY_ALUMNI_DIRECTORY_QUERY_KEYS)[number];

/** True when the query carries any discovery term (present at all, any value). */
export function isLegacyDirectoryUse(
  query: Partial<AlumniListQuery> | undefined | null,
): boolean {
  if (!query) return false;
  return LEGACY_ALUMNI_DIRECTORY_QUERY_KEYS.some(
    (key) =>
      Object.prototype.hasOwnProperty.call(query, key) &&
      query[key] !== undefined,
  );
}

/**
 * Admits a record-management list query; refuses directory-style use with the
 * registered disabled-operation response. Returns a query with no discovery
 * key so nothing downstream can run the legacy free-text match.
 */
export function admitLegacyAlumniListQuery<T extends Partial<AlumniListQuery>>(
  query: T | undefined | null,
): Omit<T, LegacyAlumniDirectoryQueryKey> {
  if (isLegacyDirectoryUse(query)) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled for this release.',
    );
  }
  const { search: _search, ...rest } = (query ?? {}) as T & { search?: string };
  return rest as Omit<T, LegacyAlumniDirectoryQueryKey>;
}
