import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { resolveRelatedEntityOrganization } from './document-related-entity.helper';

interface ScopedDocument {
  uploaded_by: string;
  related_entity_type?: string | null;
  related_entity_id?: string | null;
}

/**
 * ADR-006 read/mutate scope for one `documents` row. The table has no school
 * column; a document filed against a student/class/subject/assignment belongs
 * to that record's school, so a caller whose qualifying role rows cover only
 * another school must not reach it by UUID. Rows with no related record are
 * tenant-level content for READ. The uploader keeps their own document. A
 * refusal is the same NotFoundException as a missing row, so existence is not
 * confirmed.
 *
 * WRITE (`access: 'write'`) is stricter: a document with no related record,
 * or filed against a tenant-wide catalogue record (a course), has no school
 * to scope a school-scoped writer to, so only its uploader or a tenant-wide
 * actor may edit or delete it (CTO R-LL5 item 3). A row with only one of
 * type/id set is not "no related record": it is unresolved and refused to a
 * school-scoped caller on both paths.
 *
 * `capabilityRoles` must be the roles the route itself authorises: only role
 * rows that independently grant that capability contribute a school.
 */
export async function assertDocumentSchoolScope(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  doc: ScopedDocument,
  capabilityRoles: readonly string[],
  access: 'read' | 'write',
): Promise<void> {
  const type = doc.related_entity_type ?? null;
  const id = doc.related_entity_id ?? null;
  const unlabelled = type === null && id === null;
  if (doc.uploaded_by === actorId) return;
  if (unlabelled && access === 'read') return;
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, actorId),
    capabilityRoles,
  );
  const scope = scopeFromRoleRows(rows);
  if (rows.length === 0) throw new NotFoundException('Document not found');
  if (scope.tenantWide) return;
  if (type === null || id === null) {
    throw new NotFoundException('Document not found');
  }
  const found = await resolveRelatedEntityOrganization(
    prisma,
    tenantId,
    type,
    id,
  );
  // An unknown label, a missing record or an unresolved school is outside
  // every school-scoped caller's reach (only a tenant-wide row passes above).
  if (!found || !scopeCoversOrganization(scope, found.organizationId)) {
    if (found?.catalogue && access === 'read') return;
    throw new NotFoundException('Document not found');
  }
}
