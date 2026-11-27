import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type {
  InstitutionModelRegistrationCaseCreateDto,
  InstitutionModelRegistrationEvidenceDto,
} from './dto/university-professional-registration.dto';
import type { RegistrationPreparationAuthority } from './university-tertiary-ports';
import {
  bindingView,
  caseView,
  deriveVerification,
  readinessProjection,
  type requireChecklist,
  requirePreparer,
} from './university-registration-readiness.helper';
import {
  auditTertiary,
  lockVersionChain,
  versionConflict,
} from './university-structure-versions.helper';
import {
  requireTertiaryLeaf,
  tertiaryOrganizationWhere,
  tertiaryResourceNotFound,
  type TertiaryLeafScope,
} from './university-tertiary-scope.helper';

type Preparer = Awaited<ReturnType<typeof requirePreparer>>;
type Checklist = Awaited<ReturnType<typeof requireChecklist>>;

/** The transactional body of UniversityProfessionalRegistrationService.createCase. */
export async function createCaseInTx(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  dto: InstitutionModelRegistrationCaseCreateDto,
  learner: { id: string },
  preparer: Preparer,
  checklist: Checklist,
  digest: string,
) {
  const base = dto.supersedes_case_id
    ? await currentCase(tx, scope, dto.supersedes_case_id)
    : null;
  if (base && base.learner_student_id !== learner.id)
    throw versionConflict('The superseded case belongs to another learner');
  const stableId = base?.stable_id ?? randomUUID();
  await lockVersionChain(
    tx,
    'registration_preparation_cases',
    scope.organizationId,
    stableId,
  );
  const created = await tx.registration_preparation_cases.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: stableId,
      version_no: (base?.version_no ?? 0) + 1,
      supersedes_id: base?.id ?? null,
      learner_student_id: learner.id,
      prepared_by: scope.actorId,
      preparer_kind: preparer.kind,
      delegation_ref: preparer.delegationRef,
      regulator_ref: dto.regulator_ref,
      jurisdiction_code: dto.jurisdiction_code,
      route_ref: dto.route_ref,
      checklist_version_ref: checklist.checklistVersionRef,
      intent_id: dto.intent_id,
      intent_digest: digest,
    },
  });
  await tx.registration_checklist_items.createMany({
    data: checklist.items.map((item, index) => ({
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      case_id: created.id,
      item_key: item.itemKey,
      item_label: item.label,
      evidence_kind: item.evidenceKind,
      requires_verified: item.requiresVerified,
      sort_order: index,
    })),
  });
  if (base) await markStale(tx, scope, base.id, 'superseded');
  await auditTertiary(
    tx,
    scope,
    base ? 'registration.case.superseded' : 'registration.case.created',
    'registration_preparation_case',
    created.id,
    {
      version_no: created.version_no,
      checklist_version_ref: created.checklist_version_ref,
    },
  );
  return caseView(created);
}

/** The transactional body of UniversityProfessionalRegistrationService.bindEvidence. */
export async function bindEvidenceInTx(
  tx: Prisma.TransactionClient,
  authority: RegistrationPreparationAuthority,
  scope: TertiaryLeafScope,
  caseId: string,
  dto: InstitutionModelRegistrationEvidenceDto,
  digest: string,
) {
  await lockVersionChain(
    tx,
    'registration_evidence',
    scope.organizationId,
    caseId,
  );
  const caseRow = await currentCase(tx, scope, caseId);
  await requirePreparer(authority, scope, caseRow.learner_student_id);
  const item = await tx.registration_checklist_items.findFirst({
    where: {
      id: dto.checklist_item_id,
      case_id: caseId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: { id: true },
  });
  if (!item) throw new NotFoundException('Checklist item not found');
  const head = await tx.registration_evidence_bindings.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      case_id: caseId,
      checklist_item_id: item.id,
    },
    orderBy: { created_at: 'desc' },
    select: { id: true },
  });
  // A correction names the exact current binding; an unnamed second binding is refused.
  if ((head?.id ?? null) !== (dto.supersedes_binding_id ?? null))
    throw versionConflict('The evidence being corrected is no longer current');
  const now = new Date();
  const verification = await deriveVerification(
    authority,
    scope,
    caseRow.learner_student_id,
    dto.evidence_source,
    dto.evidence_ref,
    now,
  );
  const binding = await tx.registration_evidence_bindings.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      case_id: caseId,
      checklist_item_id: item.id,
      evidence_source: dto.evidence_source,
      evidence_ref: dto.evidence_ref,
      verification_state: verification.state,
      verification_source_ref: verification.sourceRef,
      verified_at: verification.verifiedAt,
      expires_at: verification.expiresAt,
      supersedes_id: dto.supersedes_binding_id ?? null,
      intent_id: dto.intent_id,
      intent_digest: digest,
      created_by: scope.actorId,
    },
  });
  if (dto.supersedes_binding_id)
    await markStale(tx, scope, caseId, 'evidence_corrected');
  await auditTertiary(
    tx,
    scope,
    'registration.evidence.bound',
    'registration_evidence_binding',
    binding.id,
    {
      case_id: caseId,
      verification_state: binding.verification_state,
      correction: Boolean(dto.supersedes_binding_id),
    },
  );
  return bindingView(binding);
}

export async function caseScope(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  caseId: string,
  op: 'registration_preparation.write' | 'registration_preparation.read',
) {
  const found = await prisma.registration_preparation_cases.findFirst({
    where: {
      id: caseId,
      tenant_id: context.tenantId,
      ...(await tertiaryOrganizationWhere(prisma, context, op)),
    },
    select: { organization_id: true },
  });
  if (!found) throw tertiaryResourceNotFound(op, caseId, 'Case not found');
  return requireTertiaryLeaf(prisma, context, found.organization_id, op);
}

/** An open case with no successor; anything else is a stale base (409). */
async function currentCase(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  caseId: string,
) {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const row = await tx.registration_preparation_cases.findFirst({
    where: { ...where, id: caseId },
  });
  if (!row) throw new NotFoundException('Case not found');
  const successor = await tx.registration_preparation_cases.findFirst({
    where: { ...where, supersedes_id: caseId },
    select: { id: true },
  });
  if (row.state !== 'open' || successor)
    throw versionConflict(
      'This case is stale; continue on its current version',
    );
  return row;
}

async function markStale(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  caseId: string,
  reason: string,
) {
  await tx.registration_preparation_cases.updateMany({
    where: {
      id: caseId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      state: 'open',
    },
    data: { state: 'stale', stale_reason: reason, stale_at: new Date() },
  });
  await auditTertiary(
    tx,
    scope,
    'registration.case.stale',
    'registration_preparation_case',
    caseId,
    { reason },
  );
}

/** The read body of UniversityProfessionalRegistrationService.readiness. */
export async function caseReadiness(
  prisma: PrismaService,
  authority: RegistrationPreparationAuthority,
  scope: TertiaryLeafScope,
  caseId: string,
) {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const caseRow = await prisma.registration_preparation_cases.findFirstOrThrow({
    where: { ...where, id: caseId },
  });
  await requirePreparer(authority, scope, caseRow.learner_student_id);
  const [items, bindings] = await Promise.all([
    prisma.registration_checklist_items.findMany({
      where: { ...where, case_id: caseId },
      orderBy: { sort_order: 'asc' },
      take: 200,
    }),
    prisma.registration_evidence_bindings.findMany({
      where: { ...where, case_id: caseId },
      orderBy: { created_at: 'desc' },
      take: 1000,
    }),
  ]);
  const current = await authority
    .checklist(
      caseRow.regulator_ref,
      caseRow.jurisdiction_code,
      caseRow.route_ref,
    )
    .catch(() => null);
  return readinessProjection(caseRow, items, bindings, current, new Date());
}
