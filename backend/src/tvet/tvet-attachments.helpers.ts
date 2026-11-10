import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import { LEARNER_ROLES } from '../auth/role-sets';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  attachmentOrganizationWhere,
  programOrganizationWhere,
} from './tvet-organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * R8-21 (sibling): assert the parent industry attachment belongs to the
 * caller's tenant before writing a child row (logbook entry) that references
 * it. The DB role bypasses RLS and the attachment_id FK only requires the row
 * to exist in SOME tenant, so without this a tenant-A student/teacher could
 * append a logbook entry onto tenant-B's attachment. Yields a uniform 404 for
 * missing/foreign ids (no cross-tenant existence oracle). Extracted as a free
 * function so the service stays under the backend service line limit.
 */
export async function assertAttachmentInTenant(
  prisma: PrismaService,
  tenantId: string,
  attachmentId: string,
  organizationScope?: ActorOrganizationScope,
): Promise<void> {
  const found = await prisma.industry_attachments.findFirst({
    where: {
      id: attachmentId,
      tenant_id: tenantId,
      ...(organizationScope
        ? attachmentOrganizationWhere(organizationScope)
        : {}),
    },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('Attachment not found');
}

/**
 * Caller is a "student-only" identity (no staff role) when every attached role
 * sits at or below the end-user tier (LEARNER_ROLES: parent, student).
 * Staff roles are outside that set and bypass the self-check. An empty role
 * set is treated as NOT student-only so we never restrict an un-roled service
 * caller. Mirrors ParentChildGuard.isParentOrStudentOnly / validateParentChildAccess.
 */
export function isStudentOnlyCaller(userRoles: string[]): boolean {
  if (userRoles.length === 0) return false;
  return userRoles.every((role) => LEARNER_ROLES.has(role));
}

export interface AttachmentOwnershipContext {
  userId: string;
  userRoles: string[];
  tenantId: string;
  organizationScope?: ActorOrganizationScope;
}

/**
 * Build the caller's AttachmentOwnershipContext from the authenticated request.
 * `userRoles` is attached by RolesGuard (the canonical, alias-normalised set);
 * `tenant_id`/`sub` come from the verified JWT — never from the body.
 */
export function ownerContext(req: {
  user?: { sub?: string; tenant_id?: string };
  userRoles?: string[];
  authorizedRoleRows?: Array<{ role: string; organization_id?: string | null }>;
}): AttachmentOwnershipContext {
  return {
    userId: requireActorId(req.user?.sub),
    userRoles: req.userRoles ?? [],
    tenantId: requireTenantId(req.user?.tenant_id),
    ...(req.authorizedRoleRows
      ? {
          organizationScope: {
            tenantWide: req.authorizedRoleRows.some(
              (row) => row.organization_id == null,
            ),
            organizationIds: [
              ...new Set(
                req.authorizedRoleRows.flatMap((row) =>
                  row.organization_id ? [row.organization_id] : [],
                ),
              ),
            ],
          },
        }
      : {}),
  };
}

/**
 * R62 (within-tenant write IDOR): the logbook write/edit routes grant STUDENT.
 * assertAttachmentInTenant only proves the parent attachment is in the caller's
 * tenant — within a tenant any student could enumerate a classmate's
 * attachmentId and POST/PATCH logbook content onto it (which supervisors then
 * approve). For a student-only caller, require the parent attachment's student
 * to be owned by THIS auth user: the students row whose id == attachment.student_id
 * must have profile_id == userId (tenant-scoped). Staff callers bypass. Yields a
 * uniform 403 — never an existence oracle for another trainee's attachment.
 * Mirrors ParentChildGuard.isStudentSelf.
 */
export async function assertAttachmentOwnedBySelf(
  prisma: PrismaService,
  ctx: AttachmentOwnershipContext,
  attachmentId: string,
): Promise<void> {
  if (!isStudentOnlyCaller(ctx.userRoles)) return; // staff: full access
  const attachment = await prisma.industry_attachments.findFirst({
    where: {
      id: attachmentId,
      tenant_id: ctx.tenantId,
      ...(ctx.organizationScope
        ? attachmentOrganizationWhere(ctx.organizationScope)
        : {}),
    },
    select: { student_id: true },
  });
  // The tenant check (assertAttachmentInTenant) runs alongside this and owns the
  // 404 for a missing/foreign attachment; here a missing row is simply not the
  // caller's own.
  const ownsAttachment =
    attachment !== null &&
    (await prisma.students.findFirst({
      where: {
        id: attachment.student_id,
        profile_id: ctx.userId,
        tenant_id: ctx.tenantId,
      },
      select: { id: true },
    })) !== null;
  if (!ownsAttachment) {
    throw new ForbiddenException(
      'You can only modify the logbook for your own attachment',
    );
  }
}

/**
 * Self-ownership check keyed by a logbook ENTRY id (the PATCH /logbook/:id
 * route). Resolves the entry's parent attachment_id (tenant-scoped) then defers
 * to assertAttachmentOwnedBySelf. Staff callers bypass.
 */
export async function assertLogbookEntryOwnedBySelf(
  prisma: PrismaService,
  ctx: AttachmentOwnershipContext,
  logbookId: string,
): Promise<void> {
  if (!isStudentOnlyCaller(ctx.userRoles)) return; // staff: full access
  const entry = await prisma.attachment_logbooks.findFirst({
    where: { id: logbookId, tenant_id: ctx.tenantId },
    select: { attachment_id: true },
  });
  if (!entry) {
    throw new ForbiddenException(
      'You can only modify the logbook for your own attachment',
    );
  }
  await assertAttachmentOwnedBySelf(prisma, ctx, entry.attachment_id);
}

/**
 * TOCTOU compare-and-set for an attachment status transition. A bare id-keyed
 * update flips status off a stale read, so two concurrent callers double-write
 * (e.g. two approvals, or a complete racing a grade). Guard the flip atomically:
 * updateMany scoped by tenant_id + the EXPECTED source status. count===0 means
 * either the row is absent in this tenant (404) or it already left the source
 * state between read and write (409). Re-reads the full row for the response.
 * Extracted as a free function so the service stays under the line limit.
 */
export async function transitionAttachmentStatus(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  fromStatus: string,
  data: Prisma.industry_attachmentsUncheckedUpdateManyInput,
  conflictMessage: string,
  organizationScope?: ActorOrganizationScope,
): Promise<unknown> {
  const organizationWhere = organizationScope
    ? attachmentOrganizationWhere(organizationScope)
    : {};
  const claim = await prisma.industry_attachments.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      status: fromStatus,
      ...organizationWhere,
    },
    data,
  });
  if (claim.count === 0) {
    const exists = await prisma.industry_attachments.findFirst({
      where: { id, tenant_id: tenantId, ...organizationWhere },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Attachment not found');
    throw new ConflictException(conflictMessage);
  }
  return prisma.industry_attachments.findFirst({
    where: { id, tenant_id: tenantId, ...organizationWhere },
    include: {
      // PII clamp: TEACHER reaches the grade transition (POST
      // /tvet/attachments/:id/grade); the portal renders only first/last name.
      // `students:true` would leak national_id / date_of_birth / guardian_*.
      students: { select: STUDENT_IDENTITY_SELECT },
      attachment_logbooks: { orderBy: { entry_date: 'desc' } },
    },
  });
}

/**
 * R91: an industry attachment must not end before it starts. start_date/end_date
 * are real DATE columns and a placement always spans at least the start day, so
 * equality (start == end) is legal — only end < start is rejected. Shared by the
 * create path (resolved dates) and the update path (patch merged over the stored
 * row) so a PATCH touching one bound can't invert the span.
 */
export function assertAttachmentDateOrder(
  startDate: Date,
  endDate: Date,
): void {
  if (endDate.getTime() < startDate.getTime()) {
    throw new BadRequestException('end_date must be on or after start_date');
  }
}

/**
 * R91 (update path): merge the patched bound(s) over the stored span and reject
 * an inverted result, so a PATCH moving only start or only end can't produce
 * end < start. No-op when the patch touches neither date.
 */
export function assertMergedAttachmentDateOrder(
  existing: { start_date: Date; end_date: Date },
  patch: { start_date?: string; end_date?: string },
): void {
  if (patch.start_date === undefined && patch.end_date === undefined) return;
  assertAttachmentDateOrder(
    patch.start_date !== undefined
      ? new Date(patch.start_date)
      : existing.start_date,
    patch.end_date !== undefined ? new Date(patch.end_date) : existing.end_date,
  );
}

export interface AttachmentCreateInput {
  student_id: string;
  tenant_id: string;
  enrollment_id?: string;
  company_name: string;
  company_address?: string;
  supervisor_name?: string;
  supervisor_phone?: string;
  supervisor_email?: string;
  start_date: string;
  end_date: string;
  // FR-004: the authenticated requester, recorded server-side as the proposer.
  // Never read from the wire body (the controller sets it from the JWT subject).
  proposed_by?: string;
  // FR-001: the site (industry_partners row) the placement uses; tenant-checked.
  site_partner_id?: string;
  // R78: NO `status` — mirrors the R63 decision on the PATCH path. A new
  // placement always starts at the schema default `pending` and can only
  // advance through the approve/start/complete/grade endpoints (which stamp
  // approved_by/approval_date/final_score). A client-supplied status let a
  // TEACHER create an already-`ongoing` row and grade it with no principal
  // approval on record.
}

/**
 * R51-01: industry_attachments.enrollment_id is a REQUIRED NOT-NULL FK that the
 * portal "Create Attachment" form never supplies, and the wire's supervisor_
 * phone/email map to the company_contact_* columns (there are NO
 * supervisor_phone/supervisor_email/supervisor_id/notes columns). The old raw
 * `{...dto}` spread therefore 500'd on every call (missing enrollment_id +
 * unknown args). This validates the student + enrollment FKs in the caller's
 * tenant (deriving the student's most-recent program enrollment when none is
 * supplied — 404 if the student has none) and maps the wire fields to the real
 * columns. Extracted so the service stays under the line limit.
 */
export async function resolveAttachmentCreateData(
  prisma: PrismaService,
  input: AttachmentCreateInput,
  organizationScope?: ActorOrganizationScope,
): Promise<Prisma.industry_attachmentsUncheckedCreateInput> {
  if (organizationScope) {
    const student = await prisma.students.findFirst({
      where: {
        id: input.student_id,
        tenant_id: input.tenant_id,
        deleted_at: null,
        ...(organizationScope.tenantWide
          ? {}
          : { organization_id: { in: organizationScope.organizationIds } }),
      },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
  } else {
    await assertStudentInTenant(prisma, input.tenant_id, input.student_id);
  }
  const enrollment = input.enrollment_id
    ? await prisma.student_program_enrollments.findFirst({
        where: {
          id: input.enrollment_id,
          tenant_id: input.tenant_id,
          student_id: input.student_id,
          ...(organizationScope
            ? { programs: programOrganizationWhere(organizationScope) }
            : {}),
        },
        select: { id: true },
      })
    : await prisma.student_program_enrollments.findFirst({
        where: {
          student_id: input.student_id,
          tenant_id: input.tenant_id,
          ...(organizationScope
            ? { programs: programOrganizationWhere(organizationScope) }
            : {}),
        },
        orderBy: { created_at: 'desc' },
        select: { id: true },
      });
  if (!enrollment) {
    throw new NotFoundException('No program enrollment found for this student');
  }
  return {
    tenant_id: input.tenant_id,
    student_id: input.student_id,
    enrollment_id: enrollment.id,
    company_name: input.company_name,
    company_address: input.company_address ?? null,
    supervisor_name: input.supervisor_name ?? null,
    company_contact_phone: input.supervisor_phone ?? null,
    company_contact_email: input.supervisor_email ?? null,
    start_date: new Date(input.start_date),
    end_date: new Date(input.end_date),
    // R78: `status` is deliberately NOT written here — see AttachmentCreateInput.
    // Any status still present on the wire body is ignored, so the row lands on
    // the column default (`pending`) and must walk the state machine.
  };
}
