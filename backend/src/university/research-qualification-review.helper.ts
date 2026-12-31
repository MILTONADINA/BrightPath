import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  requireStaffInHeldSchool,
  lockStaffRecord,
  STAFF_RECORD_BOUND,
} from './research-staff-records-scope.helper';

type Scope = { tenant_id: string; organization_id: string; staff_id: string };
export async function qualificationRows(
  tx: Prisma.TransactionClient,
  scope: Scope,
) {
  const approved = await tx.staff_research_qualifications.findMany({
    where: scope,
    take: STAFF_RECORD_BOUND + 1,
  });
  const drafts = await tx.research_qualification_drafts.findMany({
    where: scope,
    take: STAFF_RECORD_BOUND + 1,
  });
  const known = new Set(approved.map((row) => row.id));
  const rows = [
    ...approved.map((row) => ({ ...row, pending: false })),
    ...drafts
      .filter((row) => !known.has(row.id))
      .map((row) => ({ ...row, pending: true })),
  ];
  if (rows.length > STAFF_RECORD_BOUND)
    throw new DomainException(
      ErrorCode.RESEARCH_CAPACITY_EXCEEDED,
      'Too many qualifications',
    );
  return rows.sort((a, b) => b.valid_from.getTime() - a.valid_from.getTime());
}

export async function reviewQualification(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  staffId: string,
  id: string,
  endingReason?: string,
) {
  const staff = await requireStaffInHeldSchool(tx, context, staffId);
  const { tenantId, userId } = context;
  await lockStaffRecord(tx, tenantId, staff.id);
  const scope = {
    tenant_id: tenantId,
    organization_id: staff.organization_id,
    staff_id: staff.id,
  };
  const where = { ...scope, id };
  const draft = await tx.research_qualification_drafts.findFirst({ where });
  if (!draft) throw new NotFoundException('Qualification draft not found');
  if (
    [draft.drafted_by, staff.user_id, staff.profile_id].some(
      (person) => person?.toLowerCase() === userId.toLowerCase(),
    )
  )
    throw new ForbiddenException(
      'Another holder must review this qualification',
    );
  const current = await tx.staff_research_qualifications.findFirst({ where });
  const now = new Date();
  if (!endingReason && current) return { ...current, pending: false };
  if (endingReason) {
    if (!current) throw new NotFoundException('Qualification not approved');
    if (current.valid_to && current.valid_to <= now)
      return { ...current, pending: false };
  }
  const { code, valid_from, valid_to } = draft;
  const row = endingReason
    ? await tx.staff_research_qualifications.update({
        where,
        data: { valid_to: now },
      })
    : await tx.staff_research_qualifications.create({
        data: { ...where, code, valid_from, valid_to },
      });
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: tenantId,
      school_id: staff.organization_id,
      user_id: userId,
      action: endingReason
        ? 'research.supervisor_qualification.ended'
        : 'research.supervisor_qualification.recorded',
      resource_type: 'staff_research_qualification',
      resource_id: row.id,
      status: 'success',
      ...(endingReason ? { changes: { reason: endingReason } } : {}),
    },
  });
  return { ...row, pending: false };
}
