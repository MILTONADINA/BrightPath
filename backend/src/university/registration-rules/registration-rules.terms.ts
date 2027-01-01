import { BadRequestException } from '@nestjs/common';
import type { Prisma, tertiary_rule_events as Event } from '@prisma/client';
import type {
  RuleFamily,
  RuleActDto,
  RuleVersionDto,
} from './registration-rules.dto';
export function draftTerms(family: RuleFamily, d: RuleActDto) {
  const late = family === 'late_transition_policy';
  const {
    limits,
    authority,
    transitionKinds,
    noticeRequired,
    refundRequired,
    notation,
    effectiveFrom,
  } = d;
  const registration = [limits, authority].some((x) => x !== undefined);
  const changes = [
    transitionKinds,
    noticeRequired,
    refundRequired,
    notation,
  ].some((x) => x !== undefined);
  if (d.action === 'publish') {
    if (registration || changes || effectiveFrom !== undefined)
      throw new BadRequestException();
    return null;
  }
  if (
    !effectiveFrom ||
    (late
      ? registration ||
        !transitionKinds ||
        typeof noticeRequired !== 'boolean' ||
        typeof refundRequired !== 'boolean'
      : changes || !limits)
  )
    throw new BadRequestException();
  const kinds = transitionKinds ?? limits?.map((x) => x.kind) ?? [];
  if (
    new Set(kinds).size !== kinds.length ||
    kinds.some((k) => Object.hasOwn(Object.prototype, k))
  )
    throw new BadRequestException();
  return {
    effective_from: new Date(effectiveFrom),
    kinds,
    limits: limits?.map((x) => x.limit) ?? [],
    authority: authority ?? null,
    notation: notation ?? null,
    notice_required: noticeRequired ?? null,
    refund_required: refundRequired ?? null,
  };
}
export function terms(row: Event) {
  const {
    effective_from,
    kinds,
    limits,
    authority,
    notation,
    notice_required,
    refund_required,
  } = row;
  return {
    effective_from,
    kinds,
    limits,
    authority,
    notation,
    notice_required,
    refund_required,
  };
}
export function view(row: Event, person: string): RuleVersionDto {
  return {
    version: row.version,
    action: row.action,
    reason: row.reason,
    recordedAt: row.created_at.toISOString(),
    effectiveFrom: row.effective_from.toISOString().slice(0, 10),
    ownDraft: row.action === 'draft' && row.actor_id === person,
    ...(row.family === 'registration_policy'
      ? {
          limits: row.kinds.map((kind, i) => ({ kind, limit: row.limits[i] })),
          authority: row.authority ?? undefined,
        }
      : {
          transitionKinds: row.kinds,
          notation: row.notation ?? undefined,
          noticeRequired: row.notice_required ?? undefined,
          refundRequired: row.refund_required ?? undefined,
        }),
  };
}
// Append only. Institutions may have pre-workflow reader versions.
export async function publish(
  tx: Prisma.TransactionClient,
  row: Event,
  now: Date,
) {
  const scope = {
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
  };
  const latest = {
    where: scope,
    orderBy: { version: 'desc' as const },
    select: { version: true },
  };
  if (row.family === 'registration_policy') {
    const previous = await tx.tertiary_registration_policies.findFirst(latest);
    await tx.tertiary_registration_policies.create({
      data: {
        ...scope,
        version: (previous?.version ?? 0) + 1,
        effective_from: row.effective_from,
        accommodation_authority: row.authority,
        load_limits: Object.fromEntries(
          row.kinds.map((kind, i) => [kind, row.limits[i]]),
        ),
      },
    });
  } else {
    const previous =
      await tx.tertiary_late_transition_policies.findFirst(latest);
    if (row.notice_required === null || row.refund_required === null)
      throw new BadRequestException();
    await tx.tertiary_late_transition_policies.create({
      data: {
        ...scope,
        version: (previous?.version ?? 0) + 1,
        status: 'published',
        published_at: row.effective_from > now ? row.effective_from : now,
        transition_kinds: row.kinds,
        academic_notation: row.notation,
        notice_decision_required: row.notice_required,
        refund_decision_required: row.refund_required,
      },
    });
  }
}
