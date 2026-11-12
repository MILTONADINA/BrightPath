import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { SetExamModeDto } from './dto/university-exam-mode.dto';
import { findLatestModeActivation } from './university-exam-mode.helper';

/**
 * FR-001 mode activation. Each decision appends a new activation version for
 * one mode; approval and withdrawal of a mode never touch another mode.
 */
@Injectable()
export class UniversityExamModesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Activation history for the tenant, newest first (max 100). */
  async listModes(context: UniversityAuthorizationContext) {
    assertTenantWideOrganizationScope(context.organizationScope);
    return this.prisma.university_exam_mode_activations.findMany({
      where: { tenant_id: context.tenantId },
      orderBy: [{ exam_mode: 'asc' }, { activation_version: 'desc' }],
      take: 100,
    });
  }

  async setMode(context: UniversityAuthorizationContext, dto: SetExamModeDto) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const status = dto.decision === 'approve' ? 'approved' : 'withdrawn';

    const replay = await this.prisma.university_exam_mode_activations.findFirst(
      { where: { tenant_id: tenantId, intent_id: dto.intent_id } },
    );
    if (replay) return this.sameOrConflict(replay, dto.exam_mode, status);

    const latest = await findLatestModeActivation(
      this.prisma,
      tenantId,
      dto.exam_mode,
    );
    const latestApproved = latest?.status === 'approved';
    if (status === 'approved' && latestApproved) {
      throw new ConflictException(
        `Exam mode ${dto.exam_mode} is already approved`,
      );
    }
    if (status === 'withdrawn' && !latestApproved) {
      throw new ConflictException(`Exam mode ${dto.exam_mode} is not approved`);
    }

    try {
      return await this.prisma.university_exam_mode_activations.create({
        data: {
          tenant_id: tenantId,
          exam_mode: dto.exam_mode,
          activation_version: (latest?.activation_version ?? 0) + 1,
          status,
          authority_ref: dto.authority_ref.trim(),
          reason: dto.reason.trim(),
          actor_user_id: userId,
          intent_id: dto.intent_id,
        },
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        throw new ConflictException(
          'Exam mode changed concurrently; re-read the mode before deciding',
        );
      }
      throw error;
    }
  }

  private sameOrConflict(
    existing: { exam_mode: string; status: string },
    examMode: string,
    status: string,
  ) {
    if (existing.exam_mode !== examMode || existing.status !== status) {
      throw new ConflictException(
        'intent_id was already used for another mode decision',
      );
    }
    return existing;
  }
}
