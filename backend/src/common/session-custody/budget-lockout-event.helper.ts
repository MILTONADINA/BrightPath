/**
 * CTO-LOGIN-BUDGET-001 / INV-SEC-123: a refusal that can lock an account out
 * or trips a shared ceiling leaves a PLATFORM-level record, not just a log
 * line. An anonymous attempt has no tenant, so the record goes to the
 * platform control-plane audit facts (`control_plane_audit_facts`: closed
 * class PLATFORM_CONTROL_PLANE, no tenant column, append-only, RLS default
 * deny) through the existing writer.
 *
 * What the fact carries: the ceiling that refused, the route class, and KEYED
 * hashes (HMAC under AUTH_CEREMONY_HASH_KEY, domain separated) of the
 * submitted identifier and of the client address, so repeated trips against
 * one account or from one source correlate without either being readable. No
 * raw e-mail, no address, no digest usable without the key. When the key is
 * not configured the fact is written without the two hashes.
 *
 * One fact per (route class, ceiling, subject, window), where the subject is
 * NEVER an attacker-chosen value except for the account-wide ceiling:
 *   - address and pair ceilings: the address (hash) is the subject, whatever
 *     identifiers the requests name (the first one is recorded in the fact);
 *   - account-wide ceiling: the normalised account, one fact per account per
 *     24 h; reaching it takes more than the admitted-attempt cap of failures
 *     spent on that account, so a fact costs the attacker real guesses;
 *   - global: one.
 * Bound for an anonymous attacker with N addresses, per route class: at most
 * N address facts per 60 s window, at most N pair facts per pair window
 * (900 s), at most one global fact per 60 s, and account facts bounded by the
 * ceiling's admitted attempts divided by its cap. Changing the identifiers
 * (fresh, case or Unicode variants) never adds a fact for an address. The
 * first refusal of a window writes, the rest of the window is counted by the
 * existing signal only. A failure here is logged by name and never changes
 * the caller's answer.
 */
import { Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { PrismaService } from '../../prisma/prisma.service';
import { writeControlAudit } from '../../cohort-profiles/control-plane-audit.helper';
import { keyedHash } from '../../auth-ceremonies/ceremony-hash.helper';
import { exactInsensitive } from '../exact-identifier.helper';
import { hashKeyOf } from './login-familiar-address.helper';
import {
  normalizeBudgetIdentifier,
  normalizeMailboxIdentifier,
} from './budget-identifier.helper';
import type { BudgetRank } from './budget-ledger.helper';

export const BUDGET_LOCKOUT_ACTION = 'auth.budget_ceiling_tripped';
export const BUDGET_LOCKOUT_RESOURCE = 'login_budget';
const EVENT_THROTTLER = 'login-budget-event';
const logger = new Logger('BudgetLockoutEvent');

export interface LockoutEventInput {
  readonly routeClass: string;
  readonly ceiling: BudgetRank;
  readonly identifier: string | null;
  readonly address: string;
  readonly windowSeconds: number;
}

async function lockoutTenant(
  prisma: Pick<PrismaService, '$queryRaw'>,
  identifier: string | null,
): Promise<string | null> {
  if (!identifier) return null;
  try {
    // Attribution only, never authentication or a response difference. Exact
    // mailbox identity (tags preserved); ambiguous/unknown tenants stay private
    // platform facts. No tenant supplied by the anonymous caller is consulted.
    const email = exactInsensitive(normalizeMailboxIdentifier(identifier));
    // Prisma distinct + take deduplicates after an unbounded fetch. DISTINCT
    // must happen in PostgreSQL before LIMIT, including duplicate profiles.
    const tenants = await prisma.$queryRaw<Array<{ tenant_id: string }>>`
      SELECT DISTINCT tenant_id FROM public.profiles
      WHERE email ILIKE ${email.equals} AND tenant_id IS NOT NULL
      LIMIT 2
    `;
    return tenants.length === 1 ? tenants[0].tenant_id : null;
  } catch {
    logger.warn('lockout tenant attribution unavailable');
    return null;
  }
}

export async function recordLockoutEvent(
  deps: {
    readonly storage: ThrottlerStorage;
    readonly prisma?: Pick<
      PrismaService,
      'control_plane_audit_facts' | '$queryRaw'
    >;
  },
  input: LockoutEventInput,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<void> {
  if (!deps.prisma) return;
  try {
    const subject =
      input.ceiling === 'ceiling' && input.identifier
        ? normalizeBudgetIdentifier(input.identifier)
        : '*';
    // The address separates facts for the budgets that are about one address;
    // the account ceiling and the global one are one fact whoever tripped them.
    const scope =
      input.ceiling === 'pair' || input.ceiling === 'address'
        ? input.address
        : '*';
    const dedupe = createHash('sha256')
      .update(
        `${input.routeClass}\u0000${input.ceiling}\u0000${subject}\u0000${scope}`,
      )
      .digest('hex');
    const windowMs = Math.max(1, input.windowSeconds) * 1000;
    const first = await deps.storage.increment(
      `event:${dedupe}`,
      windowMs,
      1,
      windowMs,
      EVENT_THROTTLER,
    );
    if (first.totalHits !== 1) return;
    const key = hashKeyOf(env);
    const tenantId = await lockoutTenant(deps.prisma, input.identifier);
    await writeControlAudit(deps.prisma, {
      action: BUDGET_LOCKOUT_ACTION,
      resource_type: BUDGET_LOCKOUT_RESOURCE,
      resource_id: null,
      outcome_code: `REFUSED_${input.ceiling.toUpperCase()}`,
      actor_id: null,
      details: {
        tenant_id: tenantId,
        route_class: input.routeClass,
        ceiling: input.ceiling,
        window_seconds: input.windowSeconds,
        identifier_hash:
          key && input.identifier
            ? keyedHash(
                key,
                'lockout:identifier',
                input.identifier.trim().toLowerCase(),
              )
            : null,
        source_hash: key
          ? keyedHash(key, 'lockout:source', input.address)
          : null,
      },
    });
  } catch {
    logger.warn('lockout event could not be recorded');
  }
}
