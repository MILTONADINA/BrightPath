import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertIsoDate,
  planLevelStructureSupersession,
} from './academic-level-version.helper';
import {
  decideIntentReplay,
  mapUniqueViolation,
  toIsoDateString,
} from './academic-version-intent.helper';
import {
  assertInstitutionTypeUnchanged,
  assertNoStructureForSchool,
  assertSchemaVariantAdmitted,
  LevelRowData,
  levelStructureDigest,
  normalizeLevelRows,
} from './academic-level-structure-write.helper';
import {
  AcademicLevelActor,
  assertSchoolVisible,
  findScopedStructure,
  headOf,
  toRef,
  viewStructure,
} from './academic-level-structure-read.helper';
import {
  CreateLevelStructureDto,
  SupersedeLevelStructureDto,
} from './dto/level-structure.dto';

/**
 * Writes for versioned level structures (BP-ACADEMIC-LEVEL-001, US-24.1, FR-012).
 * A version is never updated: supersession appends the next version, and the
 * prior version's end is derived from that version's start.
 */
@Injectable()
export class AcademicLevelStructuresService {
  constructor(private readonly prisma: PrismaService) {}

  async create(actor: AcademicLevelActor, dto: CreateLevelStructureDto) {
    await assertSchoolVisible(this.prisma, actor, dto.organization_id);
    assertIsoDate(dto.effective_from, 'effective_from');
    assertSchemaVariantAdmitted(dto.institution_type, dto.schema_variant_id);
    const levels = normalizeLevelRows(dto.levels);
    const digest = levelStructureDigest({
      operation: 'create',
      actor_user_id: actor.actorUserId,
      organization_id: dto.organization_id,
      institution_type: dto.institution_type,
      effective_from: dto.effective_from,
      levels,
    });
    const replay = decideIntentReplay(
      await this.prisma.academic_level_structures.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        select: { id: true, request_digest: true },
      }),
      digest,
    );
    if (replay) return viewStructure(this.prisma, actor, replay.id);

    assertNoStructureForSchool(
      await headOf(this.prisma, actor.tenantId, dto.organization_id),
    );
    return this.insertVersion(actor, {
      organization_id: dto.organization_id,
      institution_type: dto.institution_type,
      version: 1,
      effective_from: dto.effective_from,
      supersedes_id: null,
      intent_id: dto.intent_id,
      digest,
      levels,
      action: 'academic.level.created',
    });
  }

  async supersede(
    actor: AcademicLevelActor,
    structureId: string,
    dto: SupersedeLevelStructureDto,
  ) {
    const current = await findScopedStructure(this.prisma, actor, structureId);
    assertIsoDate(dto.effective_from, 'effective_from');
    const levels = normalizeLevelRows(dto.levels);
    const digest = levelStructureDigest({
      operation: 'supersede',
      actor_user_id: actor.actorUserId,
      structure_id: structureId,
      organization_id: current.organization_id,
      institution_type: current.institution_type,
      effective_from: dto.effective_from,
      levels,
    });
    const replay = decideIntentReplay(
      await this.prisma.academic_level_structures.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        select: { id: true, request_digest: true },
      }),
      digest,
    );
    if (replay) return viewStructure(this.prisma, actor, replay.id);

    assertInstitutionTypeUnchanged(
      current.institution_type,
      dto.institution_type,
    );
    const head = await headOf(
      this.prisma,
      actor.tenantId,
      current.organization_id,
    );
    const plan = planLevelStructureSupersession({
      current: toRef(
        current,
        head && head.id !== current.id
          ? toIsoDateString(head.effective_from)
          : null,
      ),
      actorOrganizationId: current.organization_id,
      effectiveFrom: dto.effective_from,
    });
    return this.insertVersion(actor, {
      organization_id: current.organization_id,
      institution_type: current.institution_type,
      version: plan.next_version,
      effective_from: dto.effective_from,
      supersedes_id: current.id,
      intent_id: dto.intent_id,
      digest,
      levels,
      action: 'academic.level.superseded',
    });
  }

  private async insertVersion(
    actor: AcademicLevelActor,
    input: {
      organization_id: string;
      institution_type: string;
      version: number;
      effective_from: string;
      supersedes_id: string | null;
      intent_id: string;
      digest: string;
      levels: LevelRowData[];
      action: string;
    },
  ) {
    const created = await mapUniqueViolation(
      this.prisma.$transaction(async (tx) => {
        const row = await tx.academic_level_structures.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: input.organization_id,
            institution_type: input.institution_type,
            schema_variant_id: null,
            version: input.version,
            effective_from: new Date(`${input.effective_from}T00:00:00.000Z`),
            supersedes_id: input.supersedes_id,
            intent_id: input.intent_id,
            request_digest: input.digest,
            created_by: actor.actorUserId,
          },
          select: { id: true },
        });
        await tx.academic_levels.createMany({
          data: input.levels.map((level) => ({
            ...level,
            tenant_id: actor.tenantId,
            organization_id: input.organization_id,
            structure_id: row.id,
          })),
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: actor.tenantId,
            user_id: actor.actorUserId,
            action: input.action,
            resource_type: 'academic_level_structure',
            resource_id: row.id,
            status: 'success',
            changes: {
              version: input.version,
              institution_type: input.institution_type,
              level_count: input.levels.length,
              supersedes_id: input.supersedes_id,
            },
          },
        });
        return row;
      }),
      'A level structure with this version already exists for the school',
    );
    return viewStructure(this.prisma, actor, created.id);
  }
}
