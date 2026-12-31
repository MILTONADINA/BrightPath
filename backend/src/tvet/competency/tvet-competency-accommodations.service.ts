import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  TvetCompetencyAccommodationListQueryDto,
  TvetCompetencyApproveAccommodationDto,
} from '../dto/tvet-competency-versions.dto';
import { assertTvetAccommodationDefined } from './tvet-competency-accommodation';
import { listTvetAccommodationPage } from './tvet-competency-accommodation-list.helper';
import { stripTvetDigest } from './tvet-competency-attempts.helper';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import {
  assertTvetCompetencyStudent,
  isTvetCompetencyUniqueViolation,
  loadTvetCompetencyRule,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  type TvetCompetencyActor,
} from './tvet-competency-scope';

/** FR-006: approved accommodation records (append-only, superseding). */
@Injectable()
export class TvetCompetencyAccommodationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * FR-022: the approval records of one learner and unit version. Behind the
   * same deny-by-default capability as the approval itself.
   */
  async listAccommodations(
    tenantId: string,
    query: TvetCompetencyAccommodationListQueryDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.accommodation.approve',
      actor.roles,
    );
    const school = await resolveTvetCompetencySchool(
      this.prisma,
      tenantId,
      query.organization_id,
      actor,
    );
    await assertTvetCompetencyStudent(this.prisma, school, query.student_id);
    return listTvetAccommodationPage(this.prisma, school, query);
  }

  async approveAccommodation(
    tenantId: string,
    dto: TvetCompetencyApproveAccommodationDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.accommodation.approve',
      actor.roles,
    );
    const school = await resolveTvetCompetencySchool(
      this.prisma,
      tenantId,
      dto.organization_id,
      actor,
    );
    const digest = tvetCompetencyRequestDigest(
      'accommodation.approve',
      {},
      dto,
    );
    const select = {
      id: true,
      student_id: true,
      unit_version_id: true,
      rule_version_id: true,
      accommodation_key: true,
      approved_by: true,
      approval_reference: true,
      withdrawn: true,
      supersedes: true,
      created_at: true,
      request_digest: true,
    } as const;
    const prior = await this.prisma.competency_accommodations.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: school.organizationId,
        intent_id: dto.intent_id,
      },
      select,
    });
    if (resolveTvetCompetencyReplay(prior, digest) && prior)
      return stripTvetDigest(prior);
    await assertTvetCompetencyStudent(this.prisma, school, dto.student_id);
    const unit = await this.prisma.competency_unit_versions.findFirst({
      where: {
        id: dto.unit_version_id,
        tenant_id: tenantId,
        organization_id: school.organizationId,
        rule_version_id: dto.rule_version_id,
      },
      select: { id: true },
    });
    const superseded = dto.supersedes
      ? await this.prisma.competency_accommodations.findFirst({
          where: {
            id: dto.supersedes,
            tenant_id: tenantId,
            organization_id: school.organizationId,
            student_id: dto.student_id,
            unit_version_id: dto.unit_version_id,
          },
          select: { id: true },
        })
      : null;
    if (!unit || (dto.supersedes && !superseded))
      throw new NotFoundException('Not found');
    const rule = await loadTvetCompetencyRule(
      this.prisma,
      school,
      dto.rule_version_id,
    );
    assertTvetAccommodationDefined(rule, dto.accommodation_key);
    const staffId = await requireTvetCompetencyStaff(
      this.prisma,
      school,
      actor.userId,
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.competency_accommodations.create({
          data: {
            tenant_id: tenantId,
            organization_id: school.organizationId,
            student_id: dto.student_id,
            unit_version_id: unit.id,
            rule_version_id: rule.id,
            accommodation_key: dto.accommodation_key,
            approved_by: staffId,
            approval_reference: dto.approval_reference,
            withdrawn: dto.withdrawn,
            supersedes: dto.supersedes ?? null,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select,
        });
        await writeTvetCompetencyAudit(
          tx,
          school,
          actor.userId,
          'tvet.competency.accommodation.approve',
          'competency_accommodations',
          row.id,
          {
            unit_version_id: unit.id,
            rule_version_id: rule.id,
            withdrawn: dto.withdrawn,
          },
        );
        return stripTvetDigest(row);
      });
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      throw new ConflictException(
        'This accommodation was already superseded; reload',
      );
    }
  }
}
