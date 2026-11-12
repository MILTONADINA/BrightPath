import { createHmac, pbkdf2Sync } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { validatedSecret } from '../config/validated-secrets';
import type { EncryptionService } from '../common/encryption.service';
import type {
  AlumniContactKind,
  AlumniGrantPurpose,
} from '../common/graph-alumni-profile-consent-policy-helper';
import {
  assertSameIntent,
  auditConsentEvent,
  scopedWhere,
  type AlumniConsentCtx,
  type AlumniConsentDeps,
} from './alumni-consent-context.helper';
import { lockGrantKey } from './alumni-grant-versioning.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3 - contact partition (FR-008, US-50.3).
 *
 * Values are encrypted with the platform EncryptionService (AES-256-GCM, one
 * platform key; O-10-4 records `encryption_key_version` until an ADR adopts
 * per-tenant keys) and looked up by an HMAC, never by plaintext. Each update
 * is a new version; the previous version is superseded, not overwritten. No
 * directory or staff list reads this table, and no value is copied onto the
 * alumni row.
 */

export const ALUMNI_CONTACT_KEY_VERSION = 1;

/** Normalises before hashing so one address has one lookup hash. */
export function normaliseContact(kind: AlumniContactKind, value: string) {
  const trimmed = value.trim();
  return kind === 'EMAIL'
    ? trimmed.toLowerCase()
    : trimmed.replace(/[\s().-]/g, '');
}

let cachedHmacKey: Buffer | null = null;
function hmacKey(): Buffer {
  if (cachedHmacKey) return cachedHmacKey;
  let secret: string | undefined;
  try {
    secret = validatedSecret('ENCRYPTION_KEY');
  } catch {
    secret = undefined;
  }
  if (!secret || secret.length < 32) {
    throw new Error('ENCRYPTION_KEY must be at least 32 characters');
  }
  // Separate derivation (distinct salt) from the AES key.
  cachedHmacKey = pbkdf2Sync(
    secret,
    'brightpath-alumni-contact-lookup',
    100000,
    32,
    'sha256',
  );
  return cachedHmacKey;
}

export function contactLookupHash(
  tenantId: string,
  kind: AlumniContactKind,
  value: string,
): string {
  return createHmac('sha256', hmacKey())
    .update(`${tenantId}:${kind}:${normaliseContact(kind, value)}`)
    .digest('hex');
}

export interface PutContactInput {
  value: string;
  purpose: AlumniGrantPurpose;
  intent_id: string;
  expected_version: number;
}

export async function putContactPoint(
  deps: AlumniConsentDeps & { encryption: EncryptionService },
  ctx: AlumniConsentCtx,
  kind: AlumniContactKind,
  input: PutContactInput,
) {
  if (ctx.actorKind !== 'SUBJECT') {
    throw new DomainException(
      ErrorCode.ALUMNI_CONSENT_REQUIRED,
      'Only the alumnus can change their own contact points',
    );
  }
  const now = deps.now();
  const lookup = contactLookupHash(ctx.tenantId, kind, input.value);
  const row = await deps.prisma.$transaction(async (tx) => {
    await lockGrantKey(tx, ctx, 'alumni_contact_points', { kind });
    const replay = await tx.alumni_contact_points.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        intent_id: input.intent_id,
      },
    });
    if (
      assertSameIntent(replay as unknown as Record<string, unknown> | null, {
        alumni_id: ctx.alumniId,
        kind,
        value_lookup_hash: lookup,
      })
    ) {
      return replay!;
    }
    const latest = await tx.alumni_contact_points.findFirst({
      where: { ...scopedWhere(ctx), kind },
      orderBy: { version: 'desc' },
    });
    if ((latest?.version ?? 0) !== input.expected_version) {
      throw new DomainException(
        ErrorCode.ALUMNI_GRANT_VERSION_CONFLICT,
        'The contact point changed since it was read',
        { current_version: latest?.version ?? 0 },
      );
    }
    if (latest && !latest.superseded_at) {
      await tx.alumni_contact_points.updateMany({
        where: { ...scopedWhere(ctx), id: latest.id, superseded_at: null },
        data: { superseded_at: now },
      });
    }
    const created = await tx.alumni_contact_points.create({
      data: {
        ...scopedWhere(ctx),
        kind,
        value_ciphertext: deps.encryption.encrypt(
          normaliseContact(kind, input.value),
        ),
        value_lookup_hash: lookup,
        encryption_key_version: ALUMNI_CONTACT_KEY_VERSION,
        // Verification sends need a provider adapter (none configured), so a
        // new value is recorded unverified and is never treated as verified.
        verified_at: null,
        purpose: input.purpose,
        version: (latest?.version ?? 0) + 1,
        actor_id: ctx.actorUserId,
        intent_id: input.intent_id,
        effective_at: now,
      },
    });
    await auditConsentEvent(
      deps,
      ctx,
      'alumni.contact.updated',
      created.id,
      { version: created.version, purpose: input.purpose },
      tx,
    );
    return created;
  });
  // The response never echoes the value: only its version and state.
  return {
    kind,
    version: row.version,
    purpose: row.purpose,
    verified: row.verified_at !== null,
  };
}

/** Subject view of their own partition: kinds and versions, no values. */
export async function listOwnContactPoints(
  deps: Pick<AlumniConsentDeps, 'prisma'>,
  ctx: AlumniConsentCtx,
) {
  const rows = await deps.prisma.alumni_contact_points.findMany({
    where: { ...scopedWhere(ctx), superseded_at: null },
    select: { kind: true, version: true, purpose: true, verified_at: true },
    orderBy: { kind: 'asc' },
    take: 10,
  });
  return rows.map((r) => ({
    kind: r.kind,
    version: r.version,
    purpose: r.purpose,
    verified: r.verified_at !== null,
  }));
}
