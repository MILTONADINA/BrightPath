import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import { INSTITUTION_SETUP_SCHEMA } from './organization-institutions-taxonomy.constants';
import {
  type LeafContext,
  auditSetup,
  idempotencyConflict,
  isUniqueViolation,
  semanticDigest,
  taxonomyView,
  versionConflict,
} from './organization-institutions-scope.helper';
import type { PublicationApproval } from './organization-institution-approval.types';
import { InstitutionModelAppendTaxonomyDto } from './dto/organization-institutions.dto';

const [feature, migration] = INSTITUTION_SETUP_SCHEMA;

/** Latest taxonomy version on the exact leaf (tenant + organization predicates). */
export function latestTaxonomyVersion(prisma: PrismaService, ctx: LeafContext) {
  return prisma.institution_taxonomy_versions.findFirst({
    where: { tenant_id: ctx.tenantId, organization_id: ctx.organizationId },
    orderBy: { version_no: 'desc' },
  });
}

/**
 * FR-003 append after admission and leaf authorization: intent replay, base
 * version compare, then one append-only version row with its audit event.
 */
export async function appendTaxonomyVersion(
  prisma: PrismaService,
  ctx: LeafContext,
  organizationId: string,
  dto: Pick<
    InstitutionModelAppendTaxonomyDto,
    'intent_id' | 'institution_type' | 'local_label'
  > & { base_version_no: number | null },
  idempotencyKey: string,
  ownerPick?: {
    reason: string;
    assertOwner: (tx: Prisma.TransactionClient) => Promise<void>;
  },
  approval?: PublicationApproval,
) {
  const reason = ownerPick?.reason;
  const digest = semanticDigest(CAP.TAXONOMY_APPEND, {
    organization_id: organizationId,
    base_version_no: dto.base_version_no,
    institution_type: dto.institution_type,
    local_label: dto.local_label ?? null,
    ...(reason === undefined ? {} : { reason }),
    ...approval?.content,
  });
  const scope = {
    tenant_id: ctx.tenantId,
    organization_id: ctx.organizationId,
  };
  return requireAppliedSchema(feature, migration, async () => {
    const findPrior = () =>
      prisma.institution_taxonomy_versions.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
      });
    const prior = await findPrior();
    if (prior) {
      if (prior.intent_digest !== digest) throw idempotencyConflict();
      return { ...taxonomyView(prior), enabled_operations: [] as string[] };
    }
    const current = await latestTaxonomyVersion(prisma, ctx);
    if ((current?.version_no ?? null) !== dto.base_version_no) {
      throw versionConflict(current?.version_no ?? null);
    }
    try {
      return await prisma.$transaction(async (tx) => {
        await ownerPick?.assertOwner(tx);
        const approved = await approval?.inTransaction(tx);
        const row = await tx.institution_taxonomy_versions.create({
          data: {
            ...scope,
            version_no: (dto.base_version_no ?? 0) + 1,
            institution_type: dto.institution_type,
            local_label: dto.local_label ?? null,
            operation_id: CAP.TAXONOMY_APPEND,
            intent_id: dto.intent_id,
            intent_digest: digest,
            idempotency_key: idempotencyKey,
            created_by: ctx.userId,
            ...approved,
          },
        });
        await auditSetup(
          tx,
          ctx,
          'taxonomy.version.appended',
          'institution_taxonomy_version',
          row.id,
          {
            version_no: row.version_no,
            institution_type: row.institution_type,
            ...(reason === undefined ? {} : { reason }),
          },
        );
        return { ...taxonomyView(row), enabled_operations: [] as string[] };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await findPrior();
      if (raced && raced.intent_digest === digest) {
        return { ...taxonomyView(raced), enabled_operations: [] as string[] };
      }
      if (raced) throw idempotencyConflict();
      throw versionConflict(
        (await latestTaxonomyVersion(prisma, ctx))?.version_no ?? null,
      );
    }
  });
}
