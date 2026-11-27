import { NotFoundException } from '@nestjs/common';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  TvetPlacementEvidenceGapsResponseDto,
  TvetPlacementEvidenceItemDto,
  TvetPlacementEvidenceStatus,
} from './dto/tvet-placement-reads.dto';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import {
  EvidenceGap,
  evaluatePlacementEvidence,
  PLACEMENT_EVIDENCE_CLASSES,
  PLACEMENT_SUBJECT_KINDS,
  PlacementEvidenceSubject,
} from './tvet-placement-evidence.helper';

/** A missing scope matches no school, never all (fail closed). */
const NO_SCHOOL: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

/** At most one current record per subject kind and evidence class. */
const MAX_RECORDS =
  PLACEMENT_EVIDENCE_CLASSES.length * PLACEMENT_SUBJECT_KINDS.length;

export interface EvidenceReadArgs {
  tenantId: string;
  actorId: string;
  organizationScope: ActorOrganizationScope | undefined;
  /** Injected for tests; defaults to the request time. */
  now?: Date;
}

/** Evaluator gap reason -> checklist status. Anything not current blocks as absent. */
function statusOf(gap: EvidenceGap | undefined): TvetPlacementEvidenceStatus {
  if (!gap) return 'current';
  return gap.reason === 'expired' ? 'expired' : 'missing';
}

/**
 * Loads the placement under tenant plus actor leaf-school predicates (Prisma
 * bypasses RLS) and asserts placement.evidence.read in the placement's school,
 * deny by default (OWNER-GRANT-001).
 */
async function loadEvidencePlacement(
  prisma: PrismaService,
  grants: PlacementGrantSource,
  placementId: string,
  args: EvidenceReadArgs,
): Promise<PlacementEvidenceSubject> {
  const placement = await prisma.industry_attachments.findFirst({
    where: {
      id: placementId,
      tenant_id: args.tenantId,
      ...attachmentOrganizationWhere(args.organizationScope ?? NO_SCHOOL),
    },
    select: {
      id: true,
      tenant_id: true,
      enrollment_id: true,
      site_partner_id: true,
      requirement_version: true,
      students: { select: { organization_id: true } },
    },
  });
  const organizationId = placement?.students?.organization_id;
  if (!placement || !organizationId) {
    throw new NotFoundException('Attachment not found');
  }
  await assertPlacementCapability(
    grants,
    { tenantId: args.tenantId, actorId: args.actorId, organizationId },
    'placement.evidence.read',
  );
  return {
    id: placement.id,
    tenant_id: placement.tenant_id,
    enrollment_id: placement.enrollment_id,
    site_partner_id: placement.site_partner_id,
    requirement_version: placement.requirement_version,
  };
}

/**
 * The latest record per subject kind and class, for display only (owner and
 * validity window). Subject ids come from the scoped placement row. Status is
 * never derived here: it comes from the approve/start evaluator.
 */
async function latestRecords(
  prisma: PrismaService,
  placement: PlacementEvidenceSubject,
) {
  const subjects = [
    { subject_kind: 'plan', subject_id: placement.id },
    ...(placement.site_partner_id
      ? [{ subject_kind: 'site', subject_id: placement.site_partner_id }]
      : []),
  ];
  const rows = await prisma.placement_evidence_records.findMany({
    where: {
      tenant_id: placement.tenant_id,
      evidence_class: { in: [...PLACEMENT_EVIDENCE_CLASSES] },
      OR: subjects,
    },
    orderBy: { version: 'desc' },
    distinct: ['subject_kind', 'evidence_class'],
    take: MAX_RECORDS,
    select: {
      subject_kind: true,
      evidence_class: true,
      version: true,
      owner_user_id: true,
      owner_role: true,
      valid_from: true,
      valid_until: true,
    },
  });
  const byKey = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const key = `${row.subject_kind}.${row.evidence_class}`;
    if (!byKey.has(key)) byKey.set(key, row);
  }
  return byKey;
}

/**
 * feature-92 FR-002 / US-92.1: the current site and plan evidence set of a
 * placement, one item per subject kind and evidence class, evaluated by the
 * same evaluator approval and start use. A placement whose programme version
 * publishes no requirement record returns required=false and no items.
 */
export async function readPlacementEvidenceGaps(
  prisma: PrismaService,
  grants: PlacementGrantSource,
  placementId: string,
  args: EvidenceReadArgs,
): Promise<TvetPlacementEvidenceGapsResponseDto> {
  const placement = await loadEvidencePlacement(
    prisma,
    grants,
    placementId,
    args,
  );
  const now = args.now ?? new Date();
  const gate = await evaluatePlacementEvidence(prisma, placement, now);
  if (!gate.required) {
    return {
      placement_id: placement.id,
      required: false,
      evaluated_at: now,
      blocking_count: 0,
      versions: {},
      items: [],
    };
  }
  const records = await latestRecords(prisma, placement);
  const items: TvetPlacementEvidenceItemDto[] = [];
  for (const subject_kind of PLACEMENT_SUBJECT_KINDS) {
    for (const evidence_class of PLACEMENT_EVIDENCE_CLASSES) {
      const key = `${subject_kind}.${evidence_class}`;
      const gap = gate.gaps.find(
        (g) =>
          g.subject_kind === subject_kind &&
          g.evidence_class === evidence_class,
      );
      // no_site_linked: there is no site, so no site record is shown.
      const record =
        gap?.reason === 'no_site_linked' ? undefined : records.get(key);
      const currentVersion = gate.versions[key];
      const shown =
        record && (gap || record.version === currentVersion)
          ? record
          : undefined;
      items.push({
        subject_kind,
        evidence_class,
        status: statusOf(gap),
        gap_reason: gap?.reason ?? null,
        version: shown?.version ?? currentVersion ?? null,
        owner_user_id: gap ? gap.owner_user_id : (shown?.owner_user_id ?? null),
        owner_role: gap ? gap.owner_role : (shown?.owner_role ?? null),
        valid_from: shown?.valid_from ?? null,
        valid_until: shown?.valid_until ?? null,
      });
    }
  }
  return {
    placement_id: placement.id,
    required: true,
    evaluated_at: now,
    blocking_count: gate.gaps.length,
    versions: gate.versions,
    items,
  };
}
