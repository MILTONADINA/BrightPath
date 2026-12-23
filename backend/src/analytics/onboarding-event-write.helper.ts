import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface OnboardingCaller {
  userId: string;
  tenantId?: string | null;
  impersonationSessionId?: string;
}

export interface OnboardingEvent {
  eventType: string;
  stepName?: string;
  startedAt?: string;
  completedAt?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Canonical write path for both onboarding analytics HTTP routes.
 *
 * Caller identity and tenant are server-derived JWT context, kept separate
 * from the client event object so body fields can never spoof either column.
 * `$executeRaw` returns the affected-row count; exactly one row must land
 * before this function may report success.
 */
export async function persistOnboardingEvent(
  prisma: PrismaService,
  caller: OnboardingCaller,
  event: OnboardingEvent,
): Promise<{ success: true }> {
  if (!caller.userId) {
    throw new UnauthorizedException('Authenticated user context required');
  }
  if (!caller.tenantId) {
    throw new ForbiddenException('Tenant context required');
  }

  const startedAt = event.startedAt ? new Date(event.startedAt) : null;
  const completedAt = event.completedAt ? new Date(event.completedAt) : null;
  const timeSpentSeconds =
    startedAt && completedAt
      ? Math.max(
          0,
          Math.round((completedAt.getTime() - startedAt.getTime()) / 1000),
        )
      : null;
  const metadata = JSON.stringify(event.metadata ?? {});

  const inserted = await prisma.$executeRaw`
    INSERT INTO public.onboarding_analytics (
      tenant_id,
      user_id,
      event_type,
      step_name,
      started_at,
      completed_at,
      time_spent_seconds,
      metadata
    )
    VALUES (
      ${caller.tenantId}::uuid,
      ${caller.userId}::uuid,
      ${event.eventType}::text,
      ${event.stepName ?? null}::text,
      ${startedAt}::timestamptz,
      ${completedAt}::timestamptz,
      ${timeSpentSeconds}::integer,
      ${metadata}::jsonb
    )
  `;

  if (inserted !== 1) {
    throw new ServiceUnavailableException('Onboarding event was not persisted');
  }
  return { success: true };
}
