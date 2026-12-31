import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyCreateProgrammeReferenceDto } from '../dto/tvet-competency-versions.dto';
import { stripTvetDigest } from './tvet-competency-attempts.helper';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import {
  isTvetCompetencyUniqueViolation,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  type TvetCompetencyActor,
} from './tvet-competency-scope';
import { assertTvetProgrammeReference } from './tvet-competency-unit-version';

/** FR-015: a programme owns exact references to unit versions of its school. */
@Injectable()
export class TvetCompetencyProgrammeReferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async createProgrammeReference(
    tenantId: string,
    programId: string,
    dto: TvetCompetencyCreateProgrammeReferenceDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.programme_reference.create',
      actor.roles,
      undefined,
      actor.granted,
    );
    const school = await resolveTvetCompetencySchool(
      this.prisma,
      tenantId,
      dto.organization_id,
      actor,
    );
    const digest = tvetCompetencyRequestDigest(
      'programme_reference.create',
      { program_id: programId },
      dto,
    );
    const select = {
      id: true,
      program_id: true,
      unit_version_id: true,
      unit_key: true,
      created_at: true,
      request_digest: true,
    };
    const prior = await this.prisma.programme_unit_references.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: school.organizationId,
        intent_id: dto.intent_id,
      },
      select,
    });
    if (resolveTvetCompetencyReplay(prior, digest) && prior)
      return stripTvetDigest(prior);
    const [unit, program] = await Promise.all([
      this.prisma.competency_unit_versions.findFirst({
        where: {
          id: dto.unit_version_id,
          tenant_id: tenantId,
          organization_id: school.organizationId,
        },
        select: { id: true, unit_key: true, organization_id: true },
      }),
      this.prisma.programs.findFirst({
        where: { id: programId, tenant_id: tenantId },
        select: { organization_id: true },
      }),
    ]);
    if (!unit || !program) throw new NotFoundException('Not found');
    assertTvetProgrammeReference(
      { organizationId: unit.organization_id },
      { organizationId: program.organization_id },
    );
    const staffId = await requireTvetCompetencyStaff(
      this.prisma,
      school,
      actor.userId,
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.programme_unit_references.create({
          data: {
            tenant_id: tenantId,
            organization_id: school.organizationId,
            program_id: programId,
            unit_version_id: unit.id,
            unit_key: unit.unit_key,
            created_by: staffId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select,
        });
        await writeTvetCompetencyAudit(
          tx,
          school,
          actor.userId,
          'tvet.competency.programme_reference.create',
          'programme_unit_references',
          row.id,
          {
            program_id: programId,
            unit_version_id: unit.id,
          },
        );
        return stripTvetDigest(row);
      });
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      throw new ConflictException(
        'The programme already references a version of this unit',
      );
    }
  }
}
