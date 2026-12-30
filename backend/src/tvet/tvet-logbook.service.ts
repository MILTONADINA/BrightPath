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
import { approveLogbookEntryWithCas } from './tvet-logbook-approval.helper';
import {
  LOGBOOK_ENTRIES_MAX,
  assertCompleteLogbook,
} from './tvet-logbook-read.helper';
import { optionalLogbookOrganizationWhere } from './tvet-organization-scope.helper';
import { normalizeLogbookOwner } from './tvet-logbook-owner-context.helper';
import {
  assertLogbookActivityOpen,
  LOG_ENTRY_ACTIVITY,
} from './tvet-logbook-activity-guard.helper';

/**
 * Named-field shapes mapping 1:1 to writable `attachment_logbooks` columns (no
 * blind cast), so DTO/column drift is a compile error, not a runtime 500.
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
      owner.organizationScope,
    );
    // R62: a student caller may only write to their OWN attachment's logbook.
    await assertAttachmentOwnedBySelf(this.prisma, owner, input.attachment_id);
    // FR-017: no new entry on a suspended/terminated placement.
    await assertLogbookActivityOpen(this.prisma, {
      tenantId: input.tenant_id,
      placementId: input.attachment_id,
      operation: LOG_ENTRY_ACTIVITY.create,
    });
    // Attestation escalation: supervisor_comments / supervisor_signature_url are
    // the SUPERVISOR's sign-off; a student-only caller cannot self-forge them.
    const studentCaller = isStudentOnlyCaller(owner.userRoles);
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

  async findLogbookEntries(
    attachmentId: string,
    owner: AttachmentOwnershipContext | string = '',
  ) {
    const context = normalizeLogbookOwner(owner);
    const tenantId = context.tenantId;
    // Fail-closed tenant scope (R4-04): an empty tenant matches no rows.
    // INV-TRUTH-004: callers treat this as the WHOLE logbook; `take` is the
    // ceiling + 1 and assertCompleteLogbook turns the extra row into a 413
    // instead of a silently short list (see tvet-logbook-read.helper.ts).
    const entries = await this.prisma.attachment_logbooks.findMany({
      where: {
        attachment_id: attachmentId,
        tenant_id: tenantId,
        ...optionalLogbookOrganizationWhere(context.organizationScope),
      },
      orderBy: { entry_date: 'desc' },
      take: LOGBOOK_ENTRIES_MAX + 1,
    });
    return assertCompleteLogbook(entries);
  }

  async updateLogbookEntry(
    id: string,
    input: UpdateLogbookEntryInput,
    owner: AttachmentOwnershipContext,
  ) {
    const tenantId = owner.tenantId;
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.attachment_logbooks.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...optionalLogbookOrganizationWhere(owner.organizationScope),
      },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
    // R62: a student caller may only edit their OWN attachment's logbook.
    await assertLogbookEntryOwnedBySelf(this.prisma, owner, id);
    // FR-017: no entry edit on a suspended/terminated placement.
    await assertLogbookActivityOpen(this.prisma, {
      tenantId,
      placementId: existing.attachment_id,
      operation: LOG_ENTRY_ACTIVITY.update,
    });
    // Attestation escalation: a student-only caller may not forge or overwrite
    // the supervisor sign-off fields; map only supplied named columns.
    const studentCaller = isStudentOnlyCaller(owner.userRoles);
    return this.prisma.attachment_logbooks.update({
      where: { id, tenant_id: tenantId },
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
   * Approval stamps the approver onto supervisor_comments without destroying
   * the supervisor's prose, and without overwriting a concurrent edit
   * (INV-CONC-001 compare-and-set). See tvet-logbook-approval.helper.ts for the
   * full rationale and the owner-gated schema follow-up.
   */
  approveLogbookEntry(
    id: string,
    approverId: string,
    owner: AttachmentOwnershipContext | string,
  ) {
    const context = normalizeLogbookOwner(owner);
    return approveLogbookEntryWithCas(
      this.prisma,
      id,
      approverId,
      context.tenantId,
      optionalLogbookOrganizationWhere(context.organizationScope),
    );
  }
}
