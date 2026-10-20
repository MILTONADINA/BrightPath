import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { OnboardingCaller } from './onboarding-event-write.helper';
import type { CreateOnboardingStateDto } from './dto/create-onboarding-state.dto';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Durable onboarding progress for the authenticated caller. User and tenant
 * come only from the JWT context, never the body; the row is keyed on the
 * table's (user_id, persona) unique so a repeated POST updates, not duplicates.
 */
@Injectable()
export class AnalyticsOnboardingStateService {
  constructor(private readonly prisma: PrismaService) {}

  private require(caller: OnboardingCaller): {
    userId: string;
    tenantId: string;
  } {
    if (!caller.userId) {
      throw new UnauthorizedException('Authenticated user context required');
    }
    if (!caller.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    return { userId: caller.userId, tenantId: caller.tenantId };
  }

  async upsert(caller: OnboardingCaller, dto: CreateOnboardingStateDto) {
    const { userId, tenantId } = this.require(caller);
    // correlation_id is a uuid column; a non-uuid client token is kept in
    // metadata rather than failing the write.
    const uuidCorrelation = UUID_RE.test(dto.correlation_id);
    const metadata = (
      uuidCorrelation
        ? dto.metadata
        : { ...dto.metadata, correlation_id: dto.correlation_id }
    ) as Prisma.InputJsonValue;
    const fields = {
      current_step: dto.current_step,
      total_steps: dto.total_steps,
      completed_steps: dto.completed_steps.map(String),
      skipped_steps: dto.skipped_steps,
      correlation_id: uuidCorrelation ? dto.correlation_id : null,
      metadata,
    };
    return this.prisma.onboarding_state.upsert({
      where: { user_id_persona: { user_id: userId, persona: dto.persona } },
      create: {
        ...fields,
        user_id: userId,
        tenant_id: tenantId,
        persona: dto.persona,
      },
      update: { ...fields, last_updated_at: new Date() },
    });
  }

  async findIncomplete(caller: OnboardingCaller) {
    const { userId, tenantId } = this.require(caller);
    return this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, tenant_id: tenantId, completed_at: null },
      orderBy: { last_updated_at: 'desc' },
    });
  }
}
