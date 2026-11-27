import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { evaluateLeafPairing } from '../common/graph-institution-model-policy-helper';
import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import { INSTITUTION_LEAF_TYPE } from './organization-institutions-taxonomy.constants';
import {
  type SetupActor,
  auditSetup,
  institutionView,
} from './organization-institutions-scope.helper';
import { InstitutionModelCreateInstitutionDto } from './dto/organization-institutions.dto';

/**
 * FR-004 creation write: the school leaf, its one same-tenant profile and
 * taxonomy version 1 in ONE transaction, with the pairing rechecked inside it.
 */
export function createInstitutionRows(
  prisma: PrismaService,
  actor: SetupActor,
  dto: InstitutionModelCreateInstitutionDto,
  parentId: string | null,
  digest: string,
  idempotencyKey: string,
) {
  return prisma.$transaction(async (tx) => {
    const org = await tx.organizations.create({
      data: {
        tenant_id: actor.tenantId,
        name: dto.name,
        type: INSTITUTION_LEAF_TYPE,
        parent_organization_id: parentId,
      },
      select: { id: true, type: true },
    });
    const school = await tx.schools.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: org.id,
        name: dto.name,
        level: dto.institution_level ?? null,
      },
      select: { id: true },
    });
    const pairedSchoolRows = await tx.schools.count({
      where: { tenant_id: actor.tenantId, organization_id: org.id },
    });
    const pairing = evaluateLeafPairing({
      organizationType: org.type,
      pairedSchoolRows,
    });
    if (!pairing.allowed) {
      throw new DomainException(
        ErrorCode.LEAF_TYPE_INVALID,
        'The institution must be exactly one school leaf with one profile',
      );
    }
    const taxonomy = await tx.institution_taxonomy_versions.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: org.id,
        version_no: 1,
        institution_type: dto.institution_type,
        local_label: dto.local_label ?? null,
        operation_id: CAP.CREATE,
        intent_id: dto.intent_id,
        intent_digest: digest,
        idempotency_key: idempotencyKey,
        created_by: actor.userId,
      },
    });
    const ctx = { ...actor, organizationId: org.id };
    await auditSetup(tx, ctx, 'institution.created', 'organization', org.id, {
      school_id: school.id,
      organization_type: INSTITUTION_LEAF_TYPE,
    });
    await auditSetup(
      tx,
      ctx,
      'taxonomy.version.appended',
      'institution_taxonomy_version',
      taxonomy.id,
      {
        version_no: 1,
        institution_type: dto.institution_type,
      },
    );
    return institutionView(org.id, org.type, school.id, taxonomy);
  });
}
