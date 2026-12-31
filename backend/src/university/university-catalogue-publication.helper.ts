import {
  ForbiddenException,
  HttpException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  readManifestCourseDrafts,
  readManifestProgrammeDrafts,
} from './university-catalogue-reads.helper';
import {
  CatalogueManifestKind,
  type CatalogueManifestItemDto,
} from './dto/tertiary-catalogue-publication.dto';

/**
 * Roles that may publish a catalogue closure. Drafting (registrar) is a separate
 * role set; the publisher must also not have authored a draft in the manifest.
 */
export const CATALOGUE_PUBLISHER_ROLES = new Set([
  'admin',
  'vice_chancellor',
  'deputy_vice_chancellor',
]);

/** Maps each closure validator refusal to its coded HTTP error. */
export const CATALOGUE_PUBLICATION_REFUSALS: Record<
  string,
  () => HttpException
> = {
  publisher_authority: () =>
    new ForbiddenException({
      code: 'CATALOGUE_PUBLISHER_AUTHORITY_REFUSED',
      message:
        'Only a catalogue publisher who did not author the manifest drafts may publish',
    }),
  unreviewed_component: () =>
    new UnprocessableEntityException({
      code: 'CATALOGUE_COMPONENT_UNREVIEWED',
      message: 'Every manifest item and dependency must be reviewed',
    }),
  wrong_leaf: () =>
    new UnprocessableEntityException({
      code: 'CATALOGUE_ITEM_WRONG_LEAF',
      message: 'Every manifest item must belong to the publishing school',
    }),
  missing_dependency: () =>
    new UnprocessableEntityException({
      code: 'CATALOGUE_DEPENDENCY_MISSING',
      message: 'A dependency named by the manifest is not in the manifest',
    }),
};

/**
 * Looks up the leaf's draft versions named by the manifest. Returns the keys that
 * have a draft in this school and whether the publisher authored any of them.
 */
export async function loadManifestDrafts(
  tx: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  items: CatalogueManifestItemDto[],
  userId: string,
): Promise<{ found: Set<string>; authoredByPublisher: boolean }> {
  const courseKeys = items
    .filter((i) => i.kind === CatalogueManifestKind.COURSE)
    .map((i) => i.id);
  const programmeKeys = items
    .filter((i) => i.kind === CatalogueManifestKind.PROGRAMME)
    .map((i) => i.id);
  const [courses, programmes] = await Promise.all([
    courseKeys.length ? readManifestCourseDrafts(tx, leaf, courseKeys) : [],
    programmeKeys.length
      ? readManifestProgrammeDrafts(tx, leaf, programmeKeys)
      : [],
  ]);
  const found = new Set([
    ...courses.map((c) => c.course_key),
    ...programmes.map((p) => p.programme_key),
  ]);
  const authoredByPublisher = [...courses, ...programmes].some(
    (row) => row.actor_id === userId,
  );
  return { found, authoredByPublisher };
}

export interface CataloguePublicationResult {
  status: 'published' | 'replayed';
  organization_id: string;
  publication_version: number;
  item_count: number;
}

export function cataloguePublicationResult(
  row: {
    organization_id: string;
    publication_version: number;
    item_count: number;
  },
  status: 'published' | 'replayed',
): CataloguePublicationResult {
  return {
    status,
    organization_id: row.organization_id,
    publication_version: row.publication_version,
    item_count: row.item_count,
  };
}
