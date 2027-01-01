import { publicationBlockers } from './country-evidence-refs.helper';
import { findCatalogueVersion, toVersion } from './country-profiles.helper';

/** One version as read; a proposal says what it lacks. Only an operator is ever answered one. */
export async function versionWithBlockers(
  db: Parameters<typeof findCatalogueVersion>[0] &
    Parameters<typeof publicationBlockers>[0],
  code: string,
  version: number,
  operator: boolean,
) {
  const row = await findCatalogueVersion(db, code, version, operator);
  return row.status === 'PROPOSAL'
    ? {
        ...toVersion(row),
        publication_blockers: await publicationBlockers(db, row),
      }
    : toVersion(row);
}
