import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertAttachmentInTenant,
  assertAttachmentOwnedBySelf,
  assertLogbookEntryOwnedBySelf,
  isStudentOnlyCaller,
  AttachmentOwnershipContext,
} from './tvet-attachments.helpers';

/**
 * Named-field shapes that map 1:1 to the writable `attachment_logbooks`
 * columns. Building the Prisma data object from these explicitly (instead of a
 * blind `...dto as UncheckedCreateInput` cast) makes future DTO/column drift a
 * compile error, not a runtime 500 / NOT-NULL violation.
 */
export interface AddLogbookEntryInput {
  attachment_id: string;
  tenant_id: string;
  entry_date: string;
  activities_description: string;
  skills_learned?: string;
  week_number?: number;
  supervisor_comments?: string;
  supervisor_signature_url?: string;
}

export interface UpdateLogbookEntryInput {
  entry_date?: string;
  activities_description?: string;
  skills_learned?: string;
  week_number?: number;
  supervisor_comments?: string;
  supervisor_signature_url?: string;
}

/**
 * TvetLogbookService — attachment_logbooks reads/writes, extracted from
 * TvetAttachmentsService to keep that service under the line limit.
 *
 * The logbook write/edit routes grant STUDENT, so each write takes an
 * AttachmentOwnershipContext (caller sub + roles). assertAttachment*OwnedBySelf
 * restricts a student-only caller to the logbook of their OWN attachment
 * (within-tenant write IDOR — R62); staff callers bypass.
 */
@Injectable()
export class TvetLogbookService {
  constructor(private readonly prisma: PrismaService) {}

  async addLogbookEntry(
    input: AddLogbookEntryInput,
    owner: AttachmentOwnershipContext,
  ) {
    // R8-21 (sibling): the URL-supplied attachment_id is a client FK — confirm
    // the parent attachment is in the caller's tenant before the create.
    await assertAttachmentInTenant(
      this.prisma,
      input.tenant_id,
      input.attachment_id,
    );
    // R62: a student caller may only write to their OWN attachment's logbook.
    await assertAttachmentOwnedBySelf(this.prisma, owner, input.attachment_id);
    // Attestation escalation: the supervisor_comments / supervisor_signature_url
    // fields are the SUPERVISOR's sign-off. A trainee (student-only caller)
    // writes only their own logbook content — strip the attestation so a student
    // cannot self-forge a supervisor signature. Only a supervisor/instructor
    // (staff) role may set them. Mirrors assertAttachmentOwnedBySelf's tier gate.
    const studentCaller = isStudentOnlyCaller(owner.userRoles);
    // Build the prisma data object from named fields (no blind cast) so a
    // DTO/column mismatch fails the build, not at runtime.
    return this.prisma.attachment_logbooks.create({
      data: {
        tenant_id: input.tenant_id,
        attachment_id: input.attachment_id,
        entry_date: new Date(input.entry_date),
        activities_description: input.activities_description,
        skills_learned: input.skills_learned,
        week_number: input.week_number,
        supervisor_comments: studentCaller
          ? undefined
          : input.supervisor_comments,
        supervisor_signature_url: studentCaller
          ? undefined
          : input.supervisor_signature_url,
      },
    });
  }

  async findLogbookEntries(attachmentId: string, tenantId = '') {
    // Fail-closed tenant scope (R4-04): always filter by tenant_id so a caller
    // in tenant A cannot read tenant B's logbook by passing a foreign
    // attachmentId. An empty tenant context matches no rows (no leak) rather
    // than returning every tenant's entries.
    return this.prisma.attachment_logbooks.findMany({
      where: { attachment_id: attachmentId, tenant_id: tenantId },
      orderBy: { entry_date: 'desc' },
      take: 100,
    });
  }

  async updateLogbookEntry(
    id: string,
    input: UpdateLogbookEntryInput,
    owner: AttachmentOwnershipContext,
  ) {
    const tenantId = owner.tenantId;
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.attachment_logbooks.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
    // R62: a student caller may only edit their OWN attachment's logbook.
    await assertLogbookEntryOwnedBySelf(this.prisma, owner, id);
    // Attestation escalation: drop the supervisor sign-off fields
    // (supervisor_comments / supervisor_signature_url) for a student-only
    // caller — a trainee edits only their own content and may not forge or
    // overwrite the supervisor's attestation. Only staff may patch them.
    const studentCaller = isStudentOnlyCaller(owner.userRoles);
    // Map only the fields the caller supplied, from named columns (no cast).
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: {
        ...(input.entry_date !== undefined && {
          entry_date: new Date(input.entry_date),
        }),
        ...(input.activities_description !== undefined && {
          activities_description: input.activities_description,
        }),
        ...(input.skills_learned !== undefined && {
          skills_learned: input.skills_learned,
        }),
        ...(input.week_number !== undefined && {
          week_number: input.week_number,
        }),
        ...(!studentCaller &&
          input.supervisor_comments !== undefined && {
            supervisor_comments: input.supervisor_comments,
          }),
        ...(!studentCaller &&
          input.supervisor_signature_url !== undefined && {
            supervisor_signature_url: input.supervisor_signature_url,
          }),
        updated_at: new Date(),
      },
    });
  }

  /**
   * Approval is recorded as a PREFIX on supervisor_comments — never as a
   * REPLACEMENT of it.
   *
   * `attachment_logbooks` has NO approved_by / approved_at / status column
   * (schema.prisma model attachment_logbooks: id, tenant_id, attachment_id,
   * entry_date, week_number, hours_worked, activities_description,
   * skills_learned, supervisor_signature_url, supervisor_comments, uploaded_at,
   * created_at, updated_at). Both existing readers of "approved" therefore
   * derive it from this one free-text column:
   *   - tvet-stats.service.ts getPendingLogbooksCount: supervisor_comments null
   *   - portal AttachmentLogbooks.tsx isEntryApproved:
   *     supervisor_comments.startsWith('Approved by')
   * The old body wrote `Approved by <uuid>` OVER the column, irreversibly
   * destroying the supervisor's written assessment of the trainee's industry
   * attachment (prose the UI renders) and leaving a bare UUID in its place.
   *
   * Prepending the stamp and keeping the prose below it satisfies BOTH readers
   * (non-null + startsWith) while losing nothing. Re-approval by the same
   * approver is a no-op so stamps never stack.
   *
   * OWNER-GATED FOLLOW-UP (migration deliberately NOT invented here): add
   * `approved_by uuid` + `approved_at timestamptz` to attachment_logbooks
   * (mirroring industry_attachments.approved_by / approval_date), then move the
   * stats count and the portal's isEntryApproved onto those columns and stop
   * overloading supervisor_comments entirely.
   */
  async approveLogbookEntry(id: string, approverId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.attachment_logbooks.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
    const stamp = `Approved by ${approverId}`;
    const prior = existing.supervisor_comments ?? '';
    if (prior.startsWith(stamp)) return existing; // already approved: no-op
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: {
        supervisor_comments: prior.trim() ? `${stamp}\n\n${prior}` : stamp,
        updated_at: new Date(),
      },
    });
  }
}
