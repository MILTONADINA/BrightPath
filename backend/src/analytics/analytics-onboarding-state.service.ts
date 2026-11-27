import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, type onboarding_state } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { OnboardingCaller } from './onboarding-event-write.helper';
import type { CreateOnboardingStateDto } from './dto/create-onboarding-state.dto';

/**
 * Durable onboarding progress for the authenticated caller. User and tenant
 * come only from the JWT context, never the body.
 *
 * onboarding_state is unique on (user_id, persona) and has no tenant key in
 * that index, so the upsert carries the tenant predicate on the conflicting
 * row itself: a row owned by another tenant (or with a NULL tenant) is never
 * updated and the call fails with 409 instead. Prisma bypasses RLS, so this
 * predicate is the only tenant boundary for the write.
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
    const completed = dto.completed_steps.map(String);
    const isComplete = new Set(completed).size >= dto.total_steps;
    const rows = await this.prisma.$queryRaw<onboarding_state[]>(Prisma.sql`
      INSERT INTO public.onboarding_state AS os
        (user_id, tenant_id, persona, current_step, total_steps,
         completed_steps, skipped_steps, correlation_id, metadata,
         completed_at, last_updated_at)
      VALUES
        (${userId}::uuid, ${tenantId}::uuid, ${dto.persona},
         ${dto.current_step}, ${dto.total_steps}, ${completed}::text[],
         ${JSON.stringify(dto.skipped_steps)}::jsonb, ${dto.correlation_id}::uuid,
         ${JSON.stringify(dto.metadata)}::jsonb,
         CASE WHEN ${isComplete}::boolean THEN now() END, now())
      ON CONFLICT (user_id, persona) DO UPDATE SET
        current_step = EXCLUDED.current_step,
        total_steps = EXCLUDED.total_steps,
        completed_steps = EXCLUDED.completed_steps,
        skipped_steps = EXCLUDED.skipped_steps,
        metadata = EXCLUDED.metadata,
        correlation_id = COALESCE(os.correlation_id, EXCLUDED.correlation_id),
        completed_at = COALESCE(os.completed_at,
          CASE WHEN ${isComplete}::boolean THEN now() END),
        last_updated_at = now()
      WHERE os.tenant_id = EXCLUDED.tenant_id
      RETURNING os.*`);
    if (rows.length === 0) {
      throw new ConflictException(
        'Onboarding state conflicts with an existing record',
      );
    }
    return toView(rows[0]);
  }

  async findIncomplete(caller: OnboardingCaller) {
    const { userId, tenantId } = this.require(caller);
    const row = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, tenant_id: tenantId, completed_at: null },
      orderBy: { last_updated_at: 'desc' },
    });
    return row ? toView(row) : null;
  }
}

/** The column is text[]; the wire contract carries step indices as numbers. */
function toView(row: onboarding_state) {
  return { ...row, completed_steps: row.completed_steps.map(Number) };
}
