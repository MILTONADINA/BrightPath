import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { DeclareExamConflictDto } from './dto/university-exam-conflict.dto';

/**
 * FR-017 append-only conflict declarations, scoped to tenant and school and
 * bound to one registration. Replays by intent_id return the first row; a
 * replay with different content is an idempotency conflict.
 */
@Injectable()
export class UniversityExamConflictsService {
  constructor(private readonly prisma: PrismaService) {}

  async declareConflict(
    context: UniversityAuthorizationContext,
    registrationId: string,
    dto: DeclareExamConflictDto,
  ) {
    const { tenantId, userId } = context;
    assertScopeCoversOrganization(
      context.organizationScope,
      dto.organization_id,
    );
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameOrConflict(replay, registrationId, dto);
    const school = await this.prisma.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: registrationId, tenant_id: tenantId },
        select: { id: true },
      });
    if (!school || !registration) {
      throw new NotFoundException('School or registration not found');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.university_exam_conflict_declarations.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            registration_id: registrationId,
            declared_user_id: dto.declared_user_id,
            conflict_kind: dto.conflict_kind,
            reason: dto.reason.trim(),
            recorded_by: userId,
            intent_id: dto.intent_id,
          },
        });
        await tx.security_audit_log.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            event_type: 'university.exam_conflict.declared',
            severity: 'info',
            description: 'Reviewer conflict declaration recorded',
            metadata: { conflict_kind: dto.conflict_kind },
          },
        });
        return row;
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.sameOrConflict(winner, registrationId, dto);
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_conflict_declarations.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict(
    row: {
      registration_id: string;
      organization_id: string;
      declared_user_id: string;
      conflict_kind: string;
    },
    registrationId: string,
    dto: DeclareExamConflictDto,
  ) {
    const same =
      row.registration_id === registrationId &&
      row.organization_id === dto.organization_id &&
      row.declared_user_id === dto.declared_user_id &&
      row.conflict_kind === dto.conflict_kind;
    if (!same) {
      throw new ConflictException(
        'This intent was already used for a different conflict declaration',
      );
    }
    return row;
  }
}
