import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { logPlacementDenial } from './tvet-placement-conflict.helper';

/**
 * feature-92 FR-001/FR-002: the closed evidence-class enum. Each class applies
 * to BOTH the site and the plan of a placement. Keep in step with the
 * `placement_evidence_records_evidence_class_check` constraint.
 */
export const PLACEMENT_EVIDENCE_CLASSES = [
  'lawful_work_status',
  'safeguarding',
  'health_and_safety',
  'insurance',
  'accessibility',
  'effective_supervision',
  'data_ip_confidentiality',
  'complaints_and_emergency_contacts',
  'conflict_exploitation_controls',
] as const;

export type PlacementEvidenceClass =
  (typeof PLACEMENT_EVIDENCE_CLASSES)[number];
export type PlacementSubjectKind = 'site' | 'plan';
export const PLACEMENT_SUBJECT_KINDS: readonly PlacementSubjectKind[] = [
  'site',
  'plan',
];

export interface EvidenceGap {
  subject_kind: PlacementSubjectKind;
  evidence_class: PlacementEvidenceClass;
  reason: 'missing' | 'expired' | 'not_yet_valid' | 'no_site_linked';
  /** Owner named by the current evidence record; null when no record names one. */
  owner_user_id: string | null;
  owner_role: string | null;
}

export interface PlacementEvidenceGate {
  /** False when no published requirement record applies: nothing is created. */
  required: boolean;
  gaps: EvidenceGap[];
  /** `${subject_kind}.${evidence_class}` -> the current (highest) record version. */
  versions: Record<string, number>;
}

export interface PlacementEvidenceSubject {
  id: string;
  tenant_id: string;
  enrollment_id: string;
  site_partner_id: string | null;
  requirement_version: number | null;
}

/** Whether a published requirement record for the programme version requires a placement. */
async function placementRequiredFor(
  prisma: PrismaService,
  tenantId: string,
  enrollmentId: string,
  requirementVersion: number | null,
): Promise<boolean> {
  if (requirementVersion == null) return false;
  const enrollment = await prisma.student_program_enrollments.findFirst({
    where: { id: enrollmentId, tenant_id: tenantId },
    select: { program_id: true },
  });
  if (!enrollment) return false;
  const requirement = await prisma.placement_requirements.findFirst({
    where: {
      tenant_id: tenantId,
      program_id: enrollment.program_id,
      requirement_version: requirementVersion,
    },
    select: { placement_required: true },
  });
  return requirement?.placement_required === true;
}

/**
 * The latest published requirement version for the enrollment's programme, or
 * null when none exists. Bound once at proposal time so later publications do
 * not silently change an existing placement's requirement.
 */
export async function latestRequirementVersion(
  prisma: PrismaService,
  tenantId: string,
  enrollmentId: string,
): Promise<number | null> {
  const enrollment = await prisma.student_program_enrollments.findFirst({
    where: { id: enrollmentId, tenant_id: tenantId },
    select: { program_id: true },
  });
  if (!enrollment) return null;
  const latest = await prisma.placement_requirements.findFirst({
    where: { tenant_id: tenantId, program_id: enrollment.program_id },
    orderBy: { requirement_version: 'desc' },
    select: { requirement_version: true },
  });
  return latest?.requirement_version ?? null;
}

/**
 * Evaluates the site and plan evidence set at `now`. Current evidence per
 * class is the highest version recorded; it blocks when absent, not yet valid,
 * or expired (valid_until <= now). Nothing is inferred from site flags.
 */
export async function evaluatePlacementEvidence(
  prisma: PrismaService,
  placement: PlacementEvidenceSubject,
  now: Date,
): Promise<PlacementEvidenceGate> {
  const required = await placementRequiredFor(
    prisma,
    placement.tenant_id,
    placement.enrollment_id,
    placement.requirement_version,
  );
  if (!required) return { required: false, gaps: [], versions: {} };

  const records = placement.site_partner_id
    ? await prisma.placement_evidence_records.findMany({
        where: {
          tenant_id: placement.tenant_id,
          evidence_class: { in: [...PLACEMENT_EVIDENCE_CLASSES] },
          OR: [
            { subject_kind: 'site', subject_id: placement.site_partner_id },
            { subject_kind: 'plan', subject_id: placement.id },
          ],
        },
        orderBy: { version: 'desc' },
        distinct: ['subject_kind', 'evidence_class'],
        take:
          PLACEMENT_EVIDENCE_CLASSES.length * PLACEMENT_SUBJECT_KINDS.length,
      })
    : await prisma.placement_evidence_records.findMany({
        where: {
          tenant_id: placement.tenant_id,
          subject_kind: 'plan',
          subject_id: placement.id,
          evidence_class: { in: [...PLACEMENT_EVIDENCE_CLASSES] },
        },
        orderBy: { version: 'desc' },
        distinct: ['evidence_class'],
        take: PLACEMENT_EVIDENCE_CLASSES.length,
      });

  const current = new Map<string, (typeof records)[number]>();
  for (const record of records) {
    const key = `${record.subject_kind}.${record.evidence_class}`;
    if (!current.has(key)) current.set(key, record);
  }

  const gaps: EvidenceGap[] = [];
  const versions: Record<string, number> = {};
  for (const kind of PLACEMENT_SUBJECT_KINDS) {
    if (kind === 'site' && !placement.site_partner_id) {
      for (const evidence_class of PLACEMENT_EVIDENCE_CLASSES) {
        gaps.push({
          subject_kind: 'site',
          evidence_class,
          reason: 'no_site_linked',
          owner_user_id: null,
          owner_role: null,
        });
      }
      continue;
    }
    for (const evidence_class of PLACEMENT_EVIDENCE_CLASSES) {
      const record = current.get(`${kind}.${evidence_class}`);
      if (!record) {
        gaps.push({
          subject_kind: kind,
          evidence_class,
          reason: 'missing',
          owner_user_id: null,
          owner_role: null,
        });
        continue;
      }
      const owner = {
        owner_user_id: record.owner_user_id,
        owner_role: record.owner_role,
      };
      if (record.valid_from > now) {
        gaps.push({
          subject_kind: kind,
          evidence_class,
          reason: 'not_yet_valid',
          ...owner,
        });
      } else if (record.valid_until <= now) {
        gaps.push({
          subject_kind: kind,
          evidence_class,
          reason: 'expired',
          ...owner,
        });
      } else {
        versions[`${kind}.${evidence_class}`] = record.version;
      }
    }
  }
  return { required: true, gaps, versions };
}

/** Exact equality of the approver's reviewed snapshot and the server's current one. */
function sameEvidenceVersions(
  reviewed: Record<string, number>,
  current: Record<string, number>,
): boolean {
  const a = Object.keys(reviewed).sort();
  const b = Object.keys(current).sort();
  return (
    a.length === b.length &&
    a.every((key, i) => key === b[i] && reviewed[key] === current[key])
  );
}

/**
 * FR-001/FR-002/FR-004 approval gate: every gap refuses with the full list
 * (each class names its owner), and a reviewed snapshot that differs from the
 * current versions refuses with PLACEMENT.EVIDENCE.STALE.
 */
export async function gateApprovalEvidence(
  prisma: PrismaService,
  placement: PlacementEvidenceSubject,
  reviewed: Record<string, number> | undefined,
  now: Date,
  operation: 'placement.approve' | 'placement.start' = 'placement.approve',
): Promise<PlacementEvidenceGate> {
  const gate = await evaluatePlacementEvidence(prisma, placement, now);
  if (gate.gaps.length > 0) {
    logPlacementDenial(operation, ErrorCode.PLACEMENT_EVIDENCE_MISSING);
    throw new DomainException(
      ErrorCode.PLACEMENT_EVIDENCE_MISSING,
      'Placement lacks current site or plan evidence',
      { gaps: gate.gaps },
    );
  }
  if (
    reviewed !== undefined &&
    !sameEvidenceVersions(reviewed, gate.versions)
  ) {
    logPlacementDenial(operation, ErrorCode.PLACEMENT_EVIDENCE_STALE);
    throw new DomainException(
      ErrorCode.PLACEMENT_EVIDENCE_STALE,
      'Site or plan evidence changed since it was reviewed',
      { currentVersions: gate.versions },
    );
  }
  return gate;
}
