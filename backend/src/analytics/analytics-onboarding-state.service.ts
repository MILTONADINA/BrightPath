import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, type onboarding_state } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { OnboardingCaller } from './onboarding-event-write.helper';
import { toOnboardingStateView } from './onboarding-state-view.helper';
import type { CreateOnboardingStateDto } from './dto/create-onboarding-state.dto';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Most recent correlation ids remembered per row to reject late replays. */
const APPLIED_HISTORY = 20;

/**
 * Durable onboarding progress for the authenticated caller. User and tenant
 * come only from the JWT context, never the body. The row is keyed on the
 * table's (user_id, persona) unique, which has no tenant column, so the write
 * is one INSERT .. ON CONFLICT whose DO UPDATE carries the tenant predicate:
 * a row owned by another tenant (or with a NULL tenant) is never touched.
 *
 * Retries are idempotent: a repeat of any of the last APPLIED_HISTORY
 * correlation ids (so a late retry of A after B cannot roll the row back to
 * A's values), or a write to an already-completed row, changes nothing; completed steps only ever grow;
 * `completed_at` and `last_updated_at` use the database clock.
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
    // correlation_id is a uuid column; a non-uuid client token is tracked only
    // in the bounded applied-id history (replay guard) below.
    const uuidCorrelation = UUID_RE.test(dto.correlation_id);
    const key = uuidCorrelation
      ? dto.correlation_id.toLowerCase()
      : dto.correlation_id;
    const correlation = uuidCorrelation ? key : null;
    const completed = dto.completed_steps.map(String);
    const metadata = JSON.stringify(dto.metadata);
    const rows = await this.prisma.$queryRaw<onboarding_state[]>(Prisma.sql`
      INSERT INTO public.onboarding_state AS os
        (user_id, tenant_id, persona, current_step, total_steps,
         completed_steps, skipped_steps, correlation_id, metadata,
         completed_at, last_updated_at)
      VALUES
        (${userId}::uuid, ${tenantId}::uuid, ${dto.persona},
         ${dto.current_step}, ${dto.total_steps}, ${completed}::text[],
         ${JSON.stringify(dto.skipped_steps)}::jsonb, ${correlation}::uuid,
         ${metadata}::jsonb || jsonb_build_object(
           'applied_correlation_ids', jsonb_build_array(${key}::text)),
         CASE WHEN cardinality(ARRAY(SELECT DISTINCT e FROM unnest(
                ${completed}::text[]) AS e)) >= ${dto.total_steps}
              THEN now() END,
         now())
      ON CONFLICT (user_id, persona) DO UPDATE SET
        current_step = EXCLUDED.current_step,
        total_steps = EXCLUDED.total_steps,
        completed_steps = ARRAY(
          SELECT DISTINCT e FROM unnest(
            os.completed_steps || EXCLUDED.completed_steps) AS e),
        skipped_steps = EXCLUDED.skipped_steps,
        correlation_id = EXCLUDED.correlation_id,
        metadata = EXCLUDED.metadata || jsonb_build_object(
          'applied_correlation_ids', (
            SELECT COALESCE(jsonb_agg(h.v ORDER BY h.ord), '[]'::jsonb)
            FROM (SELECT t.v, t.ord FROM jsonb_array_elements_text(
                    COALESCE(os.metadata->'applied_correlation_ids', '[]'::jsonb)
                    || jsonb_build_array(${key}::text))
                  WITH ORDINALITY AS t(v, ord)
                  ORDER BY t.ord DESC LIMIT ${APPLIED_HISTORY}) AS h)),
        completed_at = CASE
          WHEN cardinality(ARRAY(SELECT DISTINCT e FROM unnest(
            os.completed_steps || EXCLUDED.completed_steps) AS e))
            >= EXCLUDED.total_steps THEN now() END,
        last_updated_at = now()
      WHERE os.tenant_id = EXCLUDED.tenant_id
        AND os.completed_at IS NULL
        AND COALESCE(os.correlation_id::text, os.metadata->>'correlation_id')
          IS DISTINCT FROM ${key}::text
        AND NOT COALESCE(
          os.metadata->'applied_correlation_ids' @> to_jsonb(${key}::text),
          false)
      RETURNING os.*`);
    if (rows.length) return toOnboardingStateView(rows[0]);
    // No row written: an idempotent replay or a completed row owned by this
    // tenant is returned as stored; anything else belongs to another scope.
    const owned = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, tenant_id: tenantId, persona: dto.persona },
    });
    if (!owned) {
      throw new ConflictException(
        'Onboarding state conflicts with an existing record',
      );
    }
    return toOnboardingStateView(owned);
  }

  async findIncomplete(caller: OnboardingCaller) {
    const { userId, tenantId } = this.require(caller);
    const row = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, tenant_id: tenantId, completed_at: null },
      orderBy: { last_updated_at: 'desc' },
    });
    return row ? toOnboardingStateView(row) : null;
  }
}
