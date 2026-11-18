import { ConflictException, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { RecordPlacementEvidenceDto } from './dto/placement-evidence.dto';
import { PublishPlacementRequirementDto } from './dto/placement-evidence.dto';

/**
 * feature-92 FR-001/FR-002 write path. Evidence and requirement versions are
 * append-only: the next version must be exactly current+1 (compare-and-set on
 * the version); replaying the same version with the same digest returns the
 * stored record; the same version with a different digest is a conflict.
 */

export async function assertSiteInTenant(
  prisma: PrismaService,
  tenantId: string,
  siteId: string,
): Promise<void> {
  const site = await prisma.industry_partners.findFirst({
    where: { id: siteId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!site) throw new NotFoundException('Site not found');
}

async function assertSubjectInTenant(
  prisma: PrismaService,
  tenantId: string,
  kind: RecordPlacementEvidenceDto['subject_kind'],
  subjectId: string,
): Promise<void> {
  if (kind === 'site') return assertSiteInTenant(prisma, tenantId, subjectId);
  const plan = await prisma.industry_attachments.findFirst({
    where: { id: subjectId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!plan) throw new NotFoundException('Placement plan not found');
}

export async function recordPlacementEvidence(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    tenantId: string;
    actorId: string;
    input: RecordPlacementEvidenceDto;
  },
) {
  const { tenantId, actorId, input } = args;
  if (!input.owner_user_id && !input.owner_role) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Evidence must name an owner (owner_user_id or owner_role)',
    );
  }
  const validFrom = new Date(input.valid_from);
  const validUntil = new Date(input.valid_until);
  if (validUntil <= validFrom) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'valid_until must be after valid_from',
    );
  }
  await assertSubjectInTenant(
    prisma,
    tenantId,
    input.subject_kind,
    input.subject_id,
  );
  const key = {
    tenant_id: tenantId,
    subject_kind: input.subject_kind,
    subject_id: input.subject_id,
    evidence_class: input.evidence_class,
  };
  const same = await prisma.placement_evidence_records.findFirst({
    where: { ...key, version: input.version },
  });
  if (same) {
    if (same.digest === input.digest) return same;
    throw new ConflictException(
      'Evidence version already recorded with a different digest',
    );
  }
  const latest = await prisma.placement_evidence_records.findFirst({
    where: key,
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const currentVersion = latest?.version ?? 0;
  if (input.version !== currentVersion + 1) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'Evidence version does not follow the current version',
      { currentVersion },
    );
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const record = await tx.placement_evidence_records.create({
        data: {
          ...key,
          version: input.version,
          owner_user_id: input.owner_user_id ?? null,
          owner_role: input.owner_role ?? null,
          valid_from: validFrom,
          valid_until: validUntil,
          digest: input.digest,
          recorded_by: actorId,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: actorId,
          action: 'CREATE',
          resourceType: 'placement_evidence',
          resourceId: record.id,
          changes: {
            subject_kind: input.subject_kind,
            evidence_class: input.evidence_class,
            version: input.version,
          },
        },
        { tx },
      );
      return record;
    });
  } catch (err) {
    // A concurrent writer took the same version: the unique key decides.
    throw new ConflictException(
      'Evidence version changed concurrently; re-read and retry',
      { cause: (err as Error).message },
    );
  }
}

export async function publishPlacementRequirement(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    tenantId: string;
    actorId: string;
    input: PublishPlacementRequirementDto;
  },
) {
  const { tenantId, actorId, input } = args;
  const program = await prisma.programs.findFirst({
    where: { id: input.program_id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!program) throw new NotFoundException('Programme not found');
  const key = { tenant_id: tenantId, program_id: input.program_id };
  const same = await prisma.placement_requirements.findFirst({
    where: { ...key, requirement_version: input.requirement_version },
  });
  if (same) {
    if (same.placement_required === input.placement_required) return same;
    throw new ConflictException(
      'Requirement version already published with a different value',
    );
  }
  const latest = await prisma.placement_requirements.findFirst({
    where: key,
    orderBy: { requirement_version: 'desc' },
    select: { requirement_version: true },
  });
  const currentVersion = latest?.requirement_version ?? 0;
  if (input.requirement_version !== currentVersion + 1) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'Requirement version does not follow the current version',
      { currentVersion },
    );
  }
  return prisma.$transaction(async (tx) => {
    const record = await tx.placement_requirements.create({
      data: {
        ...key,
        requirement_version: input.requirement_version,
        placement_required: input.placement_required,
        created_by: actorId,
      },
    });
    await audit.logAwait(
      {
        tenantId,
        userId: actorId,
        action: 'CREATE',
        resourceType: 'placement_requirement',
        resourceId: record.id,
        changes: {
          program_id: input.program_id,
          requirement_version: input.requirement_version,
          placement_required: input.placement_required,
        },
      },
      { tx },
    );
    return record;
  });
}
