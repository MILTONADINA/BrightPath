import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ProviderEgressTimeoutError,
  withProviderEgressDeadline,
} from '../common/provider-egress-deadline.helper';

/**
 * WhatsApp inbound-routing-key ownership guard for the BACKEND write path.
 *
 * `whatsapp_settings.phone_number_id` is the AUTHORITATIVE tenant-routing key
 * for inbound WhatsApp. `supabase/functions/whatsapp-webhook/tenant-resolution.ts`
 * resolves the owning tenant solely by
 *     .from('whatsapp_settings').select('tenant_id')
 *       .eq('phone_number_id', phoneNumberId).eq('is_active', true)
 * (its legacy `tenants.settings.whatsapp` fallback is retired, DEC-SETTINGS;
 * the legacy claim check below stays as a conservative uniqueness guard).
 *
 * The `store-integration-credentials` edge function was hardened (F1235), but
 * `POST /settings/integrations/whatsapp` is the writer a REAL user reaches
 * (apps/portal WhatsAppIntegrationCard -> lib/api/settings.upsertWhatsappSettings)
 * and it persisted a client-supplied `phone_number_id` with no uniqueness check
 * and no Meta ownership check. The table is unique on `tenant_id` ONLY
 * (20260620120000_integration_settings_upsert_keys_and_email.sql), so there is no
 * DB backstop: an admin of tenant B could claim tenant A's `phone_number_id` and
 * either steal A's inbound messages (while A is represented only by the legacy
 * JSON fallback) or create a second active claim that traps A's inbound traffic.
 *
 * Two independent gates, both fail-closed, mirroring the edge function:
 *   1. CLAIM UNIQUENESS — the id must not already be claimed by another tenant,
 *      in `whatsapp_settings` or in the legacy `tenants.settings` JSON path the
 *      webhook still reads. A lookup failure is 503, NEVER "unclaimed".
 *   2. META OWNERSHIP — the access token must actually be able to read that
 *      phone-number node, which only the owning WhatsApp Business account's token
 *      can do. This is what stops a FIRST claim on a number the caller does not
 *      own (uniqueness alone cannot see that). A Meta outage is 503 and nothing is
 *      written; a 4xx is a rejection.
 *
 * The reachable backend writer re-runs Gate 1 under a transaction-scoped
 * advisory lock before persisting. This helper remains independently useful for
 * the preflight and for mutation coverage of each fail-closed decision.
 */

const GRAPH_API_VERSION = 'v18.0';
const META_OWNERSHIP_TIMEOUT_MS = 10000;
const CLAIM_TAKEN = 'This WhatsApp phone number is already registered';
const LOOKUP_UNAVAILABLE = 'Unable to verify WhatsApp number ownership';
const VERIFY_UNAVAILABLE =
  'Could not verify the WhatsApp number with Meta — try again';
const NOT_OWNED = 'The WhatsApp access token does not own this phone number id';
const TOKEN_REQUIRED =
  'A WhatsApp access token is required to verify this number';

/** DI token for the Meta-verification egress. Absent in prod -> global fetch. */
export const WHATSAPP_META_FETCH = 'WHATSAPP_META_FETCH';

/** Minimal structural view of the fetch used for Meta verification. */
export type MetaFetch = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

/** Reduce to bare digits — mirrors whatsapp-webhook's legacy JSON comparison. */
export function normalizePhone(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\D/g, '') : '';
}

/**
 * Blank / whitespace-only input is a RELEASE of the routing key and is stored as
 * NULL, never as `''` — an empty string would otherwise be a routing key that
 * many tenants could hold at once.
 */
export function normalizeRoutingKey(
  value: string | null | undefined,
): string | null {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Gate 1: is `phoneNumberId` free for `tenantId` to claim?
 *
 * Backend Prisma connects as service_role and BYPASSES RLS, so the explicit
 * `tenant_id` predicate is the only isolation. Both the canonical table and the
 * legacy JSON path are checked, because a tenant that only holds the id in JSON
 * is exactly the victim whose messages would silently land in the attacker's
 * tenant. A lookup that FAILS is 503 — an outage must never read as "unclaimed".
 */
export async function assertRoutingKeyUnclaimed(
  prisma: PrismaService,
  args: { tenantId: string; phoneNumberId: string },
): Promise<void> {
  const { tenantId, phoneNumberId } = args;

  let foreign: { tenant_id: string } | null;
  try {
    foreign = await prisma.whatsapp_settings.findFirst({
      where: { phone_number_id: phoneNumberId, tenant_id: { not: tenantId } },
      select: { tenant_id: true },
    });
  } catch {
    throw new ServiceUnavailableException(LOOKUP_UNAVAILABLE);
  }
  if (foreign) throw new ConflictException(CLAIM_TAKEN);

  const digits = normalizePhone(phoneNumberId);
  if (!digits) return;

  // The webhook's legacy fallback compares DIGITS ONLY, so `+1555` stored in
  // JSON collides with `1555` submitted here. Normalize both sides identically.
  // '[^0-9]' is inlined (no backslash) so the template literal stays literal.
  let legacy: unknown;
  try {
    legacy = await prisma.$queryRaw`
      SELECT t.id
      FROM public.tenants t
      WHERE t.id <> ${tenantId}::uuid
        AND regexp_replace(
              COALESCE(t.settings -> 'whatsapp' ->> 'phone_number_id', ''),
              '[^0-9]', '', 'g'
            ) = ${digits}
      LIMIT 1
    `;
  } catch {
    throw new ServiceUnavailableException(LOOKUP_UNAVAILABLE);
  }
  if (Array.isArray(legacy) && legacy.length > 0) {
    throw new ConflictException(CLAIM_TAKEN);
  }
}

/**
 * Gate 2: prove the submitted access token owns the submitted phone-number id.
 *
 * Reading the phone-number node requires a token scoped to the WhatsApp Business
 * account that owns it (the same call integrations-messaging-test.service makes),
 * so a caller cannot name a number belonging to someone else.
 */
export async function assertMetaOwnership(
  args: { phoneNumberId: string; accessToken: string },
  fetchImpl: MetaFetch,
): Promise<void> {
  try {
    await withProviderEgressDeadline(
      META_OWNERSHIP_TIMEOUT_MS,
      async (signal) => {
        const controller = new AbortController();
        try {
          await verifyMetaOwnership(
            args,
            fetchImpl,
            AbortSignal.any([signal, controller.signal]),
          );
        } finally {
          // Error statuses leave an unread body: abort before releasing the deadline.
          controller.abort();
        }
      },
    );
  } catch (error) {
    if (error instanceof ProviderEgressTimeoutError) {
      throw new ServiceUnavailableException(VERIFY_UNAVAILABLE);
    }
    throw error;
  }
}

async function verifyMetaOwnership(
  args: { phoneNumberId: string; accessToken: string },
  fetchImpl: MetaFetch,
  signal: AbortSignal,
): Promise<void> {
  const { phoneNumberId, accessToken } = args;
  if (!accessToken) throw new BadRequestException(TOKEN_REQUIRED);

  let response: Awaited<ReturnType<MetaFetch>>;
  try {
    response = await fetchImpl(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
        phoneNumberId,
      )}?fields=id`,
      { headers: { Authorization: `Bearer ${accessToken}` }, signal },
    );
    signal.throwIfAborted();
  } catch {
    // Provider unreachable: retryable, and nothing is written.
    throw new ServiceUnavailableException(VERIFY_UNAVAILABLE);
  }

  if (!response || response.status >= 500) {
    throw new ServiceUnavailableException(VERIFY_UNAVAILABLE);
  }
  if (!response.ok) throw new ForbiddenException(NOT_OWNED);

  let payload: { id?: unknown } | null = null;
  try {
    payload = (await response.json()) as { id?: unknown } | null;
  } catch {
    payload = null;
  }
  // An echoed id of the wrong TYPE is not a match — never coerce it into one.
  const echoed = payload?.id;
  const echoedId =
    typeof echoed === 'string'
      ? echoed
      : typeof echoed === 'number'
        ? String(echoed)
        : '';
  if (echoedId !== phoneNumberId) throw new ForbiddenException(NOT_OWNED);
}

/** Default egress: native fetch, narrowed to the structural MetaFetch view. */
export const defaultMetaFetch: MetaFetch = (url, init) =>
  globalThis.fetch(url, init);

export interface ResolveRoutingKeyArgs {
  tenantId: string;
  /** Raw client input; `undefined` means "field not submitted". */
  submitted: string | null | undefined;
  submittedApiKey: string | undefined;
  existingRoutingKey: string | null | undefined;
  existingApiKeyEncrypted: string | null | undefined;
  fetchImpl?: MetaFetch;
}

/**
 * Resolve the `phone_number_id` value to persist, applying both gates when — and
 * only when — the caller is actually CLAIMING a new routing key.
 *
 * Returns `undefined` when the field was not submitted (leave the column alone),
 * `null` when the tenant is releasing its key, or the vetted id.
 *
 * An unchanged re-submission is NOT re-gated: the portal card re-posts the stored
 * `phone_number_id` on every `is_active` toggle with a blank access token, so
 * re-gating would make routine saves depend on a Meta round-trip.
 */
export async function resolveWhatsappRoutingKey(
  prisma: PrismaService,
  encryption: { decryptIfPresent(v: string | null | undefined): string | null },
  args: ResolveRoutingKeyArgs,
): Promise<string | null | undefined> {
  if (args.submitted === undefined) return undefined;

  const requested = normalizeRoutingKey(args.submitted);
  const current = normalizeRoutingKey(args.existingRoutingKey);
  if (requested === null || requested === current) return requested;

  await assertRoutingKeyUnclaimed(prisma, {
    tenantId: args.tenantId,
    phoneNumberId: requested,
  });
  await assertMetaOwnership(
    {
      phoneNumberId: requested,
      accessToken: resolveAccessToken(
        encryption,
        args.submittedApiKey,
        args.existingApiKeyEncrypted,
      ),
    },
    args.fetchImpl ?? defaultMetaFetch,
  );
  return requested;
}

/**
 * The token to verify with: the freshly submitted one, else the stored secret
 * (the portal clears the field once configured). A secret that cannot be
 * decrypted yields '' -> Gate 2 rejects with 400 rather than skipping.
 */
export function resolveAccessToken(
  encryption: { decryptIfPresent(v: string | null | undefined): string | null },
  submitted: string | undefined,
  stored: string | null | undefined,
): string {
  const fresh = typeof submitted === 'string' ? submitted.trim() : '';
  if (fresh) return fresh;
  try {
    return encryption.decryptIfPresent(stored) ?? '';
  } catch {
    return '';
  }
}
