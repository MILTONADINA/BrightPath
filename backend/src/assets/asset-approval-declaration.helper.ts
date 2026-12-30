import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { type AssetCapabilityContext } from './asset-capability.helper';
import { ASSET_CLASS_CODES } from './asset-class-enablement.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { AssetApprovalDeclarationDto } from './dto/asset-policy-versions.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/**
 * The recipe is the part that must be exact per class: who approves, the
 * statuses, separation of duties, and the offline, safety and accounting
 * semantics. Approver order is not meaningful; status order is.
 */
export function approvalRecipeDigest(dto: AssetApprovalDeclarationDto): string {
  return idempotencyFingerprint('asset.class.approval.recipe', {
    approverActors: [...dto.approverActors].sort(),
    statuses: dto.statuses,
    separationOfDuties: dto.separationOfDuties,
    offlineSemantics: dto.offlineSemantics.trim(),
    safetySemantics: dto.safetySemantics.trim(),
    accountingSemantics: dto.accountingSemantics.trim(),
  });
}

function declarationDigest(
  classCode: string,
  dto: AssetApprovalDeclarationDto,
): string {
  return idempotencyFingerprint('asset.class.approval.declaration', {
    classCode,
    organizationId: dto.organizationId,
    recipe: approvalRecipeDigest(dto),
  });
}

export function assertKnownClass(classCode: string): void {
  if (!(ASSET_CLASS_CODES as readonly string[]).includes(classCode)) {
    throw new BadRequestException('Unknown asset class');
  }
}

/**
 * FR-013 (BP-BLUEPRINT-0756-001): declares one class's approval workflow as an
 * immutable version. The same recipe already declared for a DIFFERENT class in
 * this school is refused (422 ASSET.APPROVAL.GENERIC_REUSE): the furniture
 * recipe cannot be applied to medical stock. A declaration says nothing about
 * enabling the class.
 */
export async function declareApprovalWorkflow(
  prisma: PrismaService,
  ctx: AssetCapabilityContext,
  actorId: string,
  classCode: string,
  dto: AssetApprovalDeclarationDto,
) {
  assertKnownClass(classCode);
  const recipe = approvalRecipeDigest(dto);
  const digest = declarationDigest(classCode, dto);
  try {
    return await prisma.$transaction(async (tx) => {
      const prior = await tx.asset_class_approval_declarations.findFirst({
        where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.intent_digest !== digest) {
          throw intentReusedWithDifferentRequest('approval declaration');
        }
        return { declaration: prior, replayed: true };
      }
      const reused = await tx.asset_class_approval_declarations.findFirst({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: dto.organizationId,
          recipe_digest: recipe,
          class_code: { not: classCode },
        },
        select: { class_code: true },
      });
      if (reused) {
        throw new UnprocessableEntityException({
          code: 'ASSET.APPROVAL.GENERIC_REUSE',
          message:
            'This approval recipe is already declared for another asset class. Each class needs its own safety, accounting and offline semantics.',
          reused_from_class: reused.class_code,
        });
      }
      const latest = await tx.asset_class_approval_declarations.aggregate({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: dto.organizationId,
          class_code: classCode,
        },
        _max: { version_no: true },
      });
      const declaration = await tx.asset_class_approval_declarations.create({
        data: {
          tenant_id: ctx.tenantId,
          organization_id: dto.organizationId,
          class_code: classCode,
          version_no: (latest._max.version_no ?? 0) + 1,
          approver_actors: dto.approverActors,
          statuses: dto.statuses,
          separation_of_duties: dto.separationOfDuties,
          offline_semantics: dto.offlineSemantics,
          safety_semantics: dto.safetySemantics,
          accounting_semantics: dto.accountingSemantics,
          recipe_digest: recipe,
          intent_id: dto.intent_id,
          intent_digest: digest,
          declared_by: actorId,
        },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: ctx.tenantId,
          school_id: dto.organizationId,
          user_id: actorId,
          action: 'CREATE',
          resource_type: 'AssetClassApprovalDeclaration',
          resource_id: declaration.id,
          changes: {
            event: 'asset.class.approval.declared',
            class_code: classCode,
            version_no: declaration.version_no,
          },
          status: 'success',
        },
      });
      return { declaration, replayed: false };
    });
  } catch (err) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      err.code === 'P2002'
    ) {
      throw new ConflictException(
        'Another declaration was recorded at the same time. Reload and retry.',
      );
    }
    throw err;
  }
}
