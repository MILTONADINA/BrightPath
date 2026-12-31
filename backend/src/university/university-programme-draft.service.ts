import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  readSchoolProgrammeVersions,
  readTenantCourseVersions,
} from './university-catalogue-reads.helper';
import { validateProgrammeDraft } from '../academic/tertiary-registration.helper';
import { requireOfferableProgramme } from '../institution-rules/academic-programme-read.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { isGrantHolderOnly } from '../auth/role-grants/school-grant-door.helper';
import {
  TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { CreateProgrammeDraftVersionDto } from './dto/tertiary-programme-draft.dto';
import {
  PROGRAMME_DRAFT_REFUSALS,
  latestProgrammeByKey,
  type ProgrammeVersionRow,
  programmeDraftChanged,
  programmeDraftResult,
  type ProgrammeDraftWriteResult,
} from './university-programme-draft.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

export type { ProgrammeDraftWriteResult };

/**
 * UniversityProgrammeDraftService — FR-019 / BP-TERTIARY-PROGRAMME-VERSION-001.
 * Creates or supersedes one immutable same-leaf programme draft version in one
 * Serializable transaction: school scope, replay by intent, the programme record
 * (STRUCT-PROG-004), component existence, the pure validation (same-leaf components, rule provenance, ordered interval,
 * stale base) and then the row plus its audit row. Prior versions are never changed.
 */
@Injectable()
export class UniversityProgrammeDraftService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  async createVersion(
    context: UniversityAuthorizationContext,
    dto: CreateProgrammeDraftVersionDto,
  ): Promise<ProgrammeDraftWriteResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.createInTransaction(tx, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw programmeDraftChanged();
      }
      throw error;
    }
  }

  private async createInTransaction(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: CreateProgrammeDraftVersionDto,
  ): Promise<ProgrammeDraftWriteResult> {
    const tenantId = context.tenantId;
    // Before the replay: an answer about a stored version is school-scoped.
    if (
      !scopeCoversOrganization(context.organizationScope, dto.organization_id)
    ) {
      throw new ForbiddenException({
        code: 'PROGRAMME_DRAFT_SCHOOL_SCOPE_REFUSED',
        message: 'Your role is not scoped to this school',
      });
    }
    // A person no role admitted needs the same stored grant as a course draft.
    if (isGrantHolderOnly(context.roleRows))
      await requireTertiaryCapability(
        this.grants,
        context,
        'CURRICULUM_EDIT',
        dto.organization_id,
        'PROGRAMME_DRAFT_AUTHORITY_REFUSED',
      );
    const prior = await tx.tertiary_programme_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        intent_id: dto.intent_id,
      },
    });
    if (prior) {
      if (
        prior.programme_key !== dto.programme_key ||
        prior.organization_id !== dto.organization_id ||
        // A row written before STRUCT-PROG-005 names no programme record.
        (prior.academic_program_id !== null &&
          prior.academic_program_id !== dto.academic_program_id.toLowerCase())
      ) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different programme draft',
        });
      }
      return programmeDraftResult(prior, 'replayed');
    }
    const school = await tx.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!school) {
      throw new UnprocessableEntityException({
        code: 'PROGRAMME_DRAFT_SCHOOL_NOT_FOUND',
        message: 'The school is not defined for this tenant',
      });
    }
    const programme = await requireOfferableProgramme(tx, {
      tenantId,
      organizationId: dto.organization_id,
      programmeId: dto.academic_program_id,
    });

    const components = [...new Set(dto.components ?? [])];
    const known = components.length
      ? await readTenantCourseVersions(tx, tenantId, components)
      : [];
    const knownKeys = new Set(known.map((k) => k.course_key));
    if (components.some((c) => !knownKeys.has(c))) {
      throw new UnprocessableEntityException({
        code: 'PROGRAMME_COMPONENT_UNKNOWN',
        message: 'A component course key is not defined for this tenant',
      });
    }

    const leaf: ProgrammeVersionRow[] = await readSchoolProgrammeVersions(
      tx,
      tenantId,
      dto.organization_id,
    );
    const latest = latestProgrammeByKey(leaf).get(dto.programme_key);
    const verdict = validateProgrammeDraft({
      leafId: dto.organization_id,
      componentLeafIds: known.map((k) => k.organization_id),
      // A blank reference is missing provenance, never inferred.
      ruleProvenance: (dto.rule_provenance ?? []).map((p) =>
        p.trim() === '' ? undefined : p,
      ),
      effectiveFrom: dto.effective_from,
      effectiveTo: dto.effective_to,
      baseVersion: dto.base_version,
      latestVersion: latest?.version ?? 0,
    });
    if (verdict.status === 'refused')
      throw PROGRAMME_DRAFT_REFUSALS[verdict.reason]();

    const row = await tx.tertiary_programme_versions.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        programme_key: dto.programme_key,
        academic_program_id: programme.academic_program_id,
        version: verdict.version,
        components,
        rule_provenance: dto.rule_provenance ?? [],
        effective_from: new Date(`${dto.effective_from}T00:00:00.000Z`),
        effective_to: dto.effective_to
          ? new Date(`${dto.effective_to}T00:00:00.000Z`)
          : null,
        intent_id: dto.intent_id,
        actor_id: context.userId,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: context.userId,
        action: 'tertiary.programme_draft.version_created',
        resource_type: 'tertiary_programme_version',
        resource_id: row.id,
        school_id: dto.organization_id,
        changes: {
          programme_key: dto.programme_key,
          academic_program_id: programme.academic_program_id,
          version: verdict.version,
        },
        status: 'success',
      },
    });
    return programmeDraftResult(row, 'applied');
  }
}
