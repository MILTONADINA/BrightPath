import type { PrismaService } from '../../prisma/prisma.service';
import type { ProviderCeremony } from './ceremony-catalogue';
import { ceremonyUnavailable } from './ceremony-errors.helper';
import {
  attemptDigests,
  type ProviderAttemptRecord,
} from './provider-attempt.policy';

type Db = Pick<PrismaService, 'bff_ceremony_attempts'>;

export interface ProviderAttemptBinding {
  readonly ceremony: ProviderCeremony;
  readonly state: string;
  readonly verifier: string;
  readonly redirect: string;
  readonly origin: string;
  readonly flightKey: string;
  readonly expiresAt: Date;
}

const isUniqueViolation = (error: unknown): boolean =>
  !!error &&
  typeof error === 'object' &&
  (error as { code?: unknown }).code === 'P2002';

/**
 * Feature 42 `bff_ceremony_attempts` (closed class
 * PRE_PRINCIPAL_IDENTITY_CEREMONY: anonymous browser, no principal or tenant
 * exists before the callback). Only digests are stored. A partial unique index
 * permits one PENDING attempt per (ceremony, flight digest), so a concurrent
 * second attempt cannot be created; consumption is a PENDING -> CONSUMED CAS.
 */
export class ProviderAttemptStore {
  constructor(private readonly db: Db) {}

  /** Null means another attempt is already in flight for the same key. */
  async begin(binding: ProviderAttemptBinding): Promise<string | null> {
    const d = attemptDigests(binding.ceremony);
    try {
      const row = await this.db.bff_ceremony_attempts.create({
        data: {
          ceremony: binding.ceremony,
          state_digest: d.state(binding.state),
          verifier_digest: d.verifier(binding.verifier),
          redirect_digest: d.redirect(binding.redirect),
          origin: binding.origin,
          flight_digest: d.flight(binding.flightKey),
          expires_at: binding.expiresAt,
        },
        select: { id: true },
      });
      return row.id;
    } catch (error) {
      if (isUniqueViolation(error)) return null;
      throw ceremonyUnavailable();
    }
  }

  async findByState(
    ceremony: ProviderCeremony,
    state: string,
  ): Promise<ProviderAttemptRecord | null> {
    try {
      const row = await this.db.bff_ceremony_attempts.findUnique({
        where: { state_digest: attemptDigests(ceremony).state(state) },
      });
      if (!row) return null;
      return {
        id: row.id,
        ceremony: row.ceremony as ProviderCeremony,
        stateDigest: row.state_digest,
        verifierDigest: row.verifier_digest,
        redirectDigest: row.redirect_digest,
        origin: row.origin,
        flightDigest: row.flight_digest,
        status: row.status as ProviderAttemptRecord['status'],
        expiresAt: row.expires_at,
      };
    } catch {
      throw ceremonyUnavailable();
    }
  }

  /** Invalidate every PENDING attempt of this flight key (concurrent attempt). */
  async invalidateFlight(
    ceremony: ProviderCeremony,
    flightKey: string,
    reason: string,
    nowMs: number,
  ): Promise<void> {
    await this.db.bff_ceremony_attempts
      .updateMany({
        where: {
          ceremony,
          flight_digest: attemptDigests(ceremony).flight(flightKey),
          status: 'PENDING',
        },
        data: {
          status: 'INVALIDATED',
          terminal_at: new Date(nowMs),
          terminal_reason: reason,
        },
      })
      .catch(() => undefined);
  }

  async invalidate(id: string, reason: string, nowMs: number): Promise<void> {
    await this.db.bff_ceremony_attempts
      .updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: 'INVALIDATED',
          terminal_at: new Date(nowMs),
          terminal_reason: reason,
        },
      })
      .catch(() => undefined);
  }

  /** Single-use: exactly one caller moves PENDING -> CONSUMED. */
  async consume(id: string, nowMs: number): Promise<boolean> {
    try {
      const now = new Date(nowMs);
      const result = await this.db.bff_ceremony_attempts.updateMany({
        where: { id, status: 'PENDING', expires_at: { gt: now } },
        data: {
          status: 'CONSUMED',
          terminal_at: now,
          terminal_reason: 'CONSUMED',
        },
      });
      return result.count === 1;
    } catch {
      throw ceremonyUnavailable();
    }
  }
}
