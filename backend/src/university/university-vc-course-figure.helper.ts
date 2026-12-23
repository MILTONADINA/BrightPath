import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-024 (features/feature-88-tertiary-registration.md), owner record O81: the
 * institution course figure is forward-only. It counts the `course` items of
 * each school's current catalogue publication (the highest publication_version,
 * the currency rule of university-offering-publication.helper.ts). Drafts,
 * superseded publications and old university_courses rows are not read.
 *
 * One aggregate statement, so the figure is never cut at a row cap and a failed
 * read rejects instead of becoming zero.
 */
export async function publishedCourseCount(
  prisma: PrismaService,
  tenantId: string,
): Promise<number> {
  const [figure] = await prisma.$queryRaw<Array<{ courses: number }>>`
    SELECT COUNT(*)::int AS courses
      FROM (
        SELECT DISTINCT ON (organization_id) manifest
          FROM public.tertiary_catalogue_publications
         WHERE tenant_id = ${tenantId}::uuid
         ORDER BY organization_id, publication_version DESC
      ) AS current_catalogue
     CROSS JOIN LATERAL jsonb_array_elements(current_catalogue.manifest) AS item
     WHERE item ->> 'kind' = 'course'
  `;
  return figure.courses;
}
