import { Prisma } from '@prisma/client';

/**
 * feature-62 SR-004 for readers written in SQL: the governed subject
 * assignments of a class in force now, in one tenant, as rows of
 * (organization_id, class_id, subject_id, staff_id, user_id). The version in
 * force is the highest published one per school and record key whose
 * publication and `effective_from` are not later; an ending version means the
 * assignment is not held. The class and the active staff member must belong to
 * the record's own school. Old `staff_subject_assignments` rows are not
 * included: a reader keeps its own branch for them (SR-005).
 */
export function governedClassAssignmentsSql(tenantId: string): Prisma.Sql {
  return Prisma.sql`
    SELECT record.organization_id, record.class_id, record.subject_id,
           record.staff_id, holder.user_id
    FROM (
      SELECT DISTINCT ON (version.organization_id, version.record_key)
        version.organization_id, version.class_id, version.subject_id,
        version.staff_id, version.ends
      FROM school_record_versions version
      JOIN school_record_publications publication
        ON publication.version_id = version.id
       AND publication.tenant_id = ${tenantId}::uuid
       AND publication.organization_id = version.organization_id
       AND publication.published_at <= CURRENT_TIMESTAMP
      WHERE version.tenant_id = ${tenantId}::uuid
        AND version.family = 'staff_subject_assignment'
        AND version.effective_from <= CURRENT_TIMESTAMP
      ORDER BY version.organization_id, version.record_key,
               version.version_no DESC
    ) record
    JOIN classes taught
      ON taught.id = record.class_id
     AND taught.tenant_id = ${tenantId}::uuid
     AND taught.organization_id = record.organization_id
    JOIN staff holder
      ON holder.id = record.staff_id
     AND holder.tenant_id = ${tenantId}::uuid
     AND holder.organization_id = record.organization_id
     AND holder.deleted_at IS NULL
    WHERE NOT record.ends
  `;
}
