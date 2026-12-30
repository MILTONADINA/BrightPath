import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { authorityError } from '../common/capabilities/institution-model-authority.capabilities';

/**
 * FR-011 audience derivation and the per-recipient recheck before effect.
 *
 * The audience is derived ONLY on the server, from the leaf's current
 * purpose- and channel-specific consent facts (O-62-4: read at derivation and
 * again at dispatch). The consent record's `current_recipient_id` is the only
 * subject-to-recipient relationship this feature holds; a client recipient
 * list is never read (400 RECIPIENTS_NOT_ACCEPTED). Every query is predicated
 * on tenant_id AND the leaf organization_id because Prisma bypasses RLS.
 */

/** Upper bound for one composition's derived audience (planning value). */
export const AUDIENCE_MAX = 5000;

export interface LeafScope {
  tenantId: string;
  organizationId: string;
}

export interface AudienceMember {
  consent_id: string;
  subject_id: string;
  recipient_id: string;
  consent_updated_at: Date;
}

type ConsentDb = Pick<Prisma.TransactionClient, 'institution_message_consents'>;

/** Any client-supplied audience is refused before any read. */
export function rejectClientRecipients(dto: {
  recipient_ids?: unknown;
  recipients?: unknown;
  audience?: unknown;
}): void {
  if (
    dto.recipient_ids !== undefined ||
    dto.recipients !== undefined ||
    dto.audience !== undefined
  ) {
    throw authorityError(
      'RECIPIENTS_NOT_ACCEPTED',
      'Recipients are derived by the server; a client recipient list is not accepted',
    );
  }
}

const eligibleConsent = (
  scope: LeafScope,
  purposeId: string,
  channel: string,
) => ({
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
  purpose_id: purposeId,
  channel,
  consent_granted: true,
  purpose_enabled: true,
  channel_enabled: true,
  current_recipient_id: { not: null },
});

/** Every currently consented (subject, recipient) pair for one purpose and channel. */
export async function deriveAudience(
  db: ConsentDb,
  scope: LeafScope,
  purposeId: string,
  channel: string,
): Promise<AudienceMember[]> {
  const rows = await db.institution_message_consents.findMany({
    where: eligibleConsent(scope, purposeId, channel),
    select: {
      id: true,
      subject_id: true,
      current_recipient_id: true,
      updated_at: true,
    },
    orderBy: { id: 'asc' },
    take: AUDIENCE_MAX + 1,
  });
  if (rows.length > AUDIENCE_MAX) {
    throw authorityError(
      'AUDIENCE_TOO_LARGE',
      `A derived audience is limited to ${AUDIENCE_MAX} recipients`,
    );
  }
  return rows.map((row) => ({
    consent_id: row.id,
    subject_id: row.subject_id,
    recipient_id: row.current_recipient_id as string,
    consent_updated_at: row.updated_at,
  }));
}

export interface SnapshotFacts {
  consent_id: string;
  subject_id: string;
  recipient_id: string;
}

export type RecheckVerdict =
  | { allowed: true }
  | {
      allowed: false;
      reason:
        | 'consent_withdrawn'
        | 'recipient_changed'
        | 'purpose_or_channel_disabled';
    };

/** Re-read the consent behind one snapshot row right before the provider effect. */
export async function recheckRecipient(
  db: ConsentDb,
  scope: LeafScope,
  snapshot: SnapshotFacts,
  purposeId: string,
  channel: string,
): Promise<RecheckVerdict> {
  const consent = await db.institution_message_consents.findFirst({
    where: {
      id: snapshot.consent_id,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      subject_id: snapshot.subject_id,
      purpose_id: purposeId,
      channel,
    },
    select: {
      consent_granted: true,
      purpose_enabled: true,
      channel_enabled: true,
      current_recipient_id: true,
    },
  });
  if (!consent || !consent.consent_granted)
    return { allowed: false, reason: 'consent_withdrawn' };
  if (!consent.purpose_enabled || !consent.channel_enabled) {
    return { allowed: false, reason: 'purpose_or_channel_disabled' };
  }
  if (consent.current_recipient_id !== snapshot.recipient_id) {
    return { allowed: false, reason: 'recipient_changed' };
  }
  return { allowed: true };
}

/** Digest binding the exact composed content and its version. */
export function compositionDigest(content: {
  organization_id: string;
  purpose_id: string;
  channel: string;
  content_version: number;
  subject: string | null;
  body: string;
}): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        content.organization_id,
        content.purpose_id,
        content.channel,
        content.content_version,
        content.subject,
        content.body,
      ]),
    )
    .digest('hex');
}
