/** Feature 96 FR-013: one intent id holds one person, act and content. */
import type { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { intentReused } from '../enrolment-create/enrolment-create-helper';

export interface LinkIntent {
  tenant_id: string;
  organization_id: string;
  intent_id: string;
  act: 'draft' | 'publish' | 'end';
  actor_id: string;
  content: Record<string, string>;
}

const digestOf = (intent: LinkIntent) =>
  idempotencyFingerprint('cohort-section-link-intent-v1', intent.content);

/** The link this intent was answered with; null when it is new. */
export async function linkOfIntent(
  tx: Prisma.TransactionClient,
  intent: LinkIntent,
): Promise<string | null> {
  const stored = await tx.cohort_section_link_intents.findFirst({
    where: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      intent_id: intent.intent_id,
    },
  });
  if (!stored) return null;
  if (
    stored.act !== intent.act ||
    stored.actor_id !== intent.actor_id ||
    stored.content_digest !== digestOf(intent)
  )
    throw intentReused();
  return stored.link_id;
}

export async function recordIntent(
  tx: Prisma.TransactionClient,
  intent: LinkIntent,
  linkId: string,
): Promise<void> {
  const { content: _content, ...row } = intent;
  await tx.cohort_section_link_intents.create({
    data: { ...row, link_id: linkId, content_digest: digestOf(intent) },
  });
}
