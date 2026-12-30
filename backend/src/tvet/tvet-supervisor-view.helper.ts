import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  TvetPlacementLogPageQueryDto,
  TvetPlacementSupervisorViewDto,
} from './dto/logbook-sync.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import {
  pageOf,
  PLACEMENT_LOG_PAGE_MAX,
} from './tvet-logbook-sync-read.helper';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import { logPlacementDenial } from './tvet-placement-conflict.helper';
import { countEntryAttestations } from './tvet-supervisor-view-count.helper';

/** Bounded read of one placement's supervisor assignment history. */
export const SUPERVISOR_HISTORY_MAX = 100;

/**
 * Authorizes the caller as the CURRENT staff supervisor of record of one
 * placement in their tenant and leaf school. Another school or tenant answers
 * the generic not-found; anyone else in scope is PLACEMENT.SUPERVISOR.NOT_CURRENT.
 */
async function loadSupervisedPlacement(
  prisma: PrismaService,
  ctx: AttachmentOwnershipContext,
  placementId: string,
) {
  if (!ctx.organizationScope) {
    logPlacementDenial(
      'placement.supervisor.view',
      'ORGANIZATION_SCOPE_MISSING',
    );
    throw new ForbiddenException('School scope required');
  }
  const placement = await prisma.industry_attachments.findFirst({
    where: {
      id: placementId,
      tenant_id: ctx.tenantId,
      ...attachmentOrganizationWhere(ctx.organizationScope),
    },
    select: {
      id: true,
      status: true,
      start_date: true,
      end_date: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!placement) throw new NotFoundException('Attachment not found');
  const organizationId = placement.students.organization_id;
  const assignments = await prisma.placement_supervisor_assignments.findMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: organizationId,
      placement_id: placementId,
    },
    orderBy: { valid_from: 'desc' },
    take: SUPERVISOR_HISTORY_MAX,
    select: {
      id: true,
      kind: true,
      staff_user_id: true,
      valid_from: true,
      valid_to: true,
    },
  });
  const current = assignments.find((a) => a.valid_to === null);
  if (
    !current ||
    current.kind !== 'staff' ||
    current.staff_user_id !== ctx.userId
  ) {
    logPlacementDenial(
      'placement.supervisor.view',
      ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT,
    );
    throw new DomainException(
      ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT,
      'The caller is not the current supervisor of record for this placement',
    );
  }
  return { placement, organizationId, assignments, current };
}

const dateOnly = (d: Date) => d.toISOString().slice(0, 10);

/**
 * feature-92 FR-014 / US-92.7: the purpose-scoped supervisor read. It returns
 * only what attesting needs: the placement's state and dates, the current
 * (non-superseded) entry versions, evidence metadata (purpose and scan state;
 * never storage paths or learner contact data) and the attestation counts of
 * each exact version. Every query carries tenant and leaf-school predicates;
 * at most 100 entries per page; related reads are bounded by the page.
 */
export async function supervisorPlacementView(
  prisma: PrismaService,
  ctx: AttachmentOwnershipContext,
  placementId: string,
  query?: TvetPlacementLogPageQueryDto,
): Promise<TvetPlacementSupervisorViewDto> {
  const { placement, organizationId, assignments, current } =
    await loadSupervisedPlacement(prisma, ctx, placementId);
  const { page, limit, skip } = pageOf(query);
  const rows = await prisma.attachment_logbooks.findMany({
    where: {
      tenant_id: ctx.tenantId,
      attachment_id: placementId,
      industry_attachments: { students: { organization_id: organizationId } },
      superseding_entries: { none: {} },
    },
    orderBy: [{ entry_date: 'desc' }, { id: 'asc' }],
    skip,
    take: limit + 1,
    select: {
      id: true,
      entry_version: true,
      entry_date: true,
      week_number: true,
      hours_worked: true,
      activities_description: true,
      skills_learned: true,
    },
  });
  const entries = rows.slice(0, limit);
  const versions = entries.map((e) => ({
    logbook_id: e.id,
    entry_version: e.entry_version,
  }));
  const scoped = { tenant_id: ctx.tenantId, organization_id: organizationId };
  const [attestations, evidence] = versions.length
    ? await Promise.all([
        prisma.placement_log_attestations.findMany({
          where: { ...scoped, OR: versions },
          // One row per (version, signer, kind); a supervisor signer must have
          // held an assignment, so the history bound caps signers per version.
          take: versions.length * (SUPERVISOR_HISTORY_MAX + 1),
          select: {
            logbook_id: true,
            entry_version: true,
            signer_id: true,
            kind: true,
            server_received_at: true,
            signer_authority_snapshot: true,
          },
        }),
        prisma.placement_log_evidence.findMany({
          where: { ...scoped, OR: versions },
          orderBy: { created_at: 'asc' },
          take: versions.length * PLACEMENT_LOG_PAGE_MAX,
          select: {
            id: true,
            logbook_id: true,
            entry_version: true,
            purpose: true,
            scan_state: true,
          },
        }),
      ])
    : [[], []];

  return {
    placement: {
      id: placement.id,
      status: placement.status,
      start_date: dateOnly(placement.start_date),
      end_date: dateOnly(placement.end_date),
      assignment_id: current.id,
    },
    entries: entries.map((e) => {
      const counts = countEntryAttestations(e, attestations, assignments);
      return {
        id: e.id,
        entry_version: e.entry_version,
        entry_date: dateOnly(e.entry_date),
        week_number: e.week_number,
        hours_worked: e.hours_worked,
        activities_description: e.activities_description,
        skills_learned: e.skills_learned,
        ...counts,
        verification:
          counts.counted_supervisor_attestations > 0
            ? ('attested' as const)
            : ('unverified_claim' as const),
        evidence: evidence
          .filter(
            (x) => x.logbook_id === e.id && x.entry_version === e.entry_version,
          )
          .map((x) => ({
            id: x.id,
            entry_version: x.entry_version,
            purpose: x.purpose,
            scan_state: x.scan_state,
          })),
      };
    }),
    page,
    limit,
    has_more: rows.length > limit,
  };
}
