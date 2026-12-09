import { AuthCeremonyStore, type CeremonyRow } from './auth-ceremony.store';
import { Prisma } from '@prisma/client';
import { asPrisma } from '../common/testing/in-memory-where';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { CeremonyConfig } from './ceremony-lifetimes.config';
import { RECOVERY_CLAIM_LEASE_MS } from './recovery-provider-timeout.helper';
import type {
  IdentityProviderAdapter,
  ProviderFactor,
  ProviderOutcome,
} from './identity-provider.adapter';

/** Release-1 approved values (AUTH-CEREMONY-LIFETIMES), supplied as env in tests. */
export const APPROVED_ENV: Record<string, string> = {
  AUTH_RECOVERY_LINK_TTL_SECONDS: '1800',
  AUTH_SETUP_LINK_TTL_SECONDS: String(3 * 24 * 3600),
  AUTH_CEREMONY_ISSUANCE_LIMIT: '3',
  AUTH_CEREMONY_ISSUANCE_WINDOW_SECONDS: '3600',
  AUTH_CEREMONY_CLAIM_ATTEMPTS: '3',
  AUTH_CEREMONY_VERIFICATION_LIMIT: '3',
  AUTH_CEREMONY_VERIFICATION_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_SOURCE_LIMIT: '500',
  AUTH_CEREMONY_GLOBAL_LIMIT: '5000',
  AUTH_CEREMONY_HASH_KEY: Buffer.alloc(32, 7).toString('base64url'),
};

export const SECRET_CANARY = 'Canary-Pa55word-é中-DO-NOT-LOG';

/** Existing CAS assertions retain their write-only spy; model the new lock reads. */
export function ceremonyStoreSqlDouble(
  q: (sql: Prisma.Sql) => Promise<unknown>,
) {
  const db = asPrisma({
    $queryRaw: (sql: Prisma.Sql) => {
      if (sql.sql.includes('pg_advisory_xact_lock')) return Promise.resolve([]);
      if (sql.sql.includes('SELECT subject_user_id, purpose')) {
        return Promise.resolve([
          { subject_user_id: 'u1', purpose: 'recovery' },
        ]);
      }
      if (sql.sql.includes('UPDATE public.auth_ceremonies sibling'))
        return Promise.resolve([]);
      return q(sql);
    },
    $transaction: (work: (tx: object) => Promise<unknown>): Promise<unknown> =>
      work(db),
  });
  return new AuthCeremonyStore(db);
}

/** In-memory twin of AuthCeremonyStore with the same CAS semantics. */
export class MemoryCeremonyStore {
  rows: Array<
    CeremonyRow & {
      token_hash: string;
      purpose: string;
      origin: string;
      expires: number;
      attempts: number;
    }
  > = [];
  events: Array<{
    ceremonyId: string | null;
    subjectUserId: string | null;
    kind: string;
  }> = [];
  now = 0;

  issue(i: {
    purpose: string;
    subjectUserId: string;
    tokenHash: string;
    origin: string;
    ttlSeconds: number;
  }) {
    for (const r of this.rows) {
      if (
        r.subject_user_id === i.subjectUserId &&
        r.purpose === i.purpose &&
        r.outcome === 'pending' &&
        !r.claimed_at
      )
        r.outcome = 'superseded';
    }
    const expires = this.now + i.ttlSeconds * 1000;
    this.rows.push({
      id: `c${this.rows.length + 1}`,
      subject_user_id: i.subjectUserId,
      claim_intent_id: null,
      claimed_at: null,
      attempt_count: 0,
      lease_expired: false,
      outcome: 'pending',
      token_hash: i.tokenHash,
      purpose: i.purpose,
      origin: i.origin,
      expires,
      attempts: 0,
    });
    return Promise.resolve(new Date(expires));
  }
  find(tokenHash: string, purpose: string) {
    for (const row of this.rows) {
      row.lease_expired =
        row.claimed_at !== null &&
        row.claimed_at.getTime() + RECOVERY_CLAIM_LEASE_MS <= this.now;
    }
    return Promise.resolve(
      this.rows.find(
        (r) => r.token_hash === tokenHash && r.purpose === purpose,
      ) ?? null,
    );
  }
  async attempt(i: {
    tokenHash: string;
    purpose: string;
    origin: string;
    attemptLimit: number;
    intentId?: string;
  }) {
    const r = this.rows.find(
      (x) =>
        x.token_hash === i.tokenHash &&
        x.purpose === i.purpose &&
        x.origin === i.origin &&
        x.outcome === 'pending' &&
        (!x.claimed_at ||
          x.claimed_at.getTime() + RECOVERY_CLAIM_LEASE_MS <= this.now) &&
        x.expires > this.now &&
        x.attempts < i.attemptLimit,
    );
    if (!r) return Promise.resolve(null);
    if (i.intentId && !(await this.claim(r.id, i.intentId))) {
      throw new DomainException(
        ErrorCode.AUTH_CEREMONY_CONFLICT,
        'Another completion of this link is in progress.',
      );
    }
    r.attempts += 1;
    if (!i.intentId) r.attempt_count += 1;
    return Promise.resolve({ ...r });
  }
  claim(id: string, intentId: string) {
    const claimed = this.claimNow(id, intentId);
    const row = this.rows.find((r) => r.id === id);
    if (claimed && row) row.attempt_count += 1;
    return Promise.resolve(claimed);
  }
  private claimNow(id: string, intentId: string) {
    const r = this.rows.find(
      (x) =>
        x.id === id &&
        (!x.claimed_at ||
          x.claimed_at.getTime() + RECOVERY_CLAIM_LEASE_MS <= this.now) &&
        x.outcome === 'pending',
    );
    if (!r) return false;
    if (
      this.rows.some(
        (s) =>
          s.id !== id &&
          s.subject_user_id === r.subject_user_id &&
          s.purpose === r.purpose &&
          s.claimed_at !== null &&
          (s.outcome === 'indeterminate' ||
            (s.outcome === 'pending' &&
              s.claimed_at.getTime() + RECOVERY_CLAIM_LEASE_MS > this.now)),
      )
    )
      return false;
    r.claimed_at = new Date(this.now);
    r.claim_intent_id = intentId;
    r.lease_expired = false;
    return true;
  }
  resume(id: string, intentId: string, generation: number) {
    const row = this.rows.find(
      (r) =>
        r.id === id &&
        r.claim_intent_id === intentId &&
        r.attempt_count === generation &&
        r.outcome === 'indeterminate',
    );
    if (!row) return Promise.resolve(null);
    row.outcome = 'pending';
    row.attempt_count += 1;
    row.claimed_at = new Date(this.now);
    return Promise.resolve({ ...row });
  }
  release(id: string, intentId: string, generation: number) {
    const r = this.rows.find(
      (x) =>
        x.id === id &&
        x.claim_intent_id === intentId &&
        x.attempt_count === generation &&
        x.outcome === 'pending',
    );
    if (r) {
      r.claimed_at = null;
      r.claim_intent_id = null;
    }

    return Promise.resolve(r ? 'RELEASED' : 'SUPERSEDED');
  }
  settle(
    id: string,
    intentId: string,
    outcome: 'completed' | 'indeterminate',
    _db: unknown,
    generation: number,
  ) {
    const r = this.rows.find(
      (x) =>
        x.id === id &&
        x.claim_intent_id === intentId &&
        x.attempt_count === generation &&
        ['pending', 'indeterminate'].includes(x.outcome),
    );
    if (!r) return Promise.resolve(false);
    r.outcome = outcome;
    if (outcome === 'completed') {
      for (const sibling of this.rows) {
        if (
          sibling.id !== id &&
          sibling.subject_user_id === r.subject_user_id &&
          sibling.purpose === r.purpose &&
          sibling.outcome === 'pending'
        )
          sibling.outcome = 'superseded';
      }
    }
    return Promise.resolve(true);
  }
  event(e: {
    ceremonyId: string | null;
    subjectUserId: string | null;
    kind: string;
  }) {
    this.events.push(e);

    return Promise.resolve();
  }
  asStore(): AuthCeremonyStore {
    return this as unknown as AuthCeremonyStore;
  }
}

/** Budget twin: durable counters keyed by scope+subject, shared by "instances". */
export class MemoryBudgets {
  counts = new Map<string, number>();
  charge(
    _c: CeremonyConfig,
    charges: ReadonlyArray<{ scope: string; subject: string; limit: number }>,
  ) {
    let ok = true;
    for (const ch of charges) {
      const k = `${ch.scope}|${ch.subject}`;
      const n = (this.counts.get(k) ?? 0) + 1;
      this.counts.set(k, n);
      if (n > ch.limit) ok = false;
    }
    return Promise.resolve(ok);
  }
}

/** Sandbox provider: no network, scripted outcomes, records every call. */
export class SandboxProvider implements IdentityProviderAdapter {
  calls: string[] = [];
  passwords = new Map<string, string>();
  factors = new Map<string, ProviderFactor[]>();
  setPasswordOutcome: 'ok' | 'rejected' | 'unavailable' = 'ok';
  verifyOutcome: 'ok' | 'rejected' | 'unavailable' = 'ok';
  revokeOutcome: 'ok' | 'unavailable' = 'ok';
  revoked: string[] = [];

  private out<T>(
    kind: 'ok' | 'rejected' | 'unavailable',
    value: T,
  ): ProviderOutcome<T> {
    return kind === 'ok' ? { kind, value } : { kind };
  }
  setPassword(
    subject: string,
    password: string,
    _signal: AbortSignal,
  ): Promise<ProviderOutcome> {
    this.calls.push(`setPassword:${subject}`);
    if (this.setPasswordOutcome === 'ok') this.passwords.set(subject, password);
    return Promise.resolve(this.out(this.setPasswordOutcome, undefined));
  }
  revokeAllSessions(subject: string): Promise<ProviderOutcome> {
    this.revoked.push(subject);
    return Promise.resolve(this.out(this.revokeOutcome, undefined));
  }
  listFactors(subject: string) {
    return Promise.resolve(this.out('ok', this.factors.get(subject) ?? []));
  }
  enrolTotp(subject: string) {
    const list = this.factors.get(subject) ?? [];
    const factorId = `f${list.length + 1}`;
    list.push({ factorId, type: 'totp', verified: false });
    this.factors.set(subject, list);
    return Promise.resolve(
      this.out('ok', {
        factorId,
        otpauthUri: `otpauth://totp/x?secret=${SECRET_CANARY}`,
      }),
    );
  }
  verifyTotp(subject: string, factorId: string) {
    const f = (this.factors.get(subject) ?? []).find(
      (x) => x.factorId === factorId,
    );
    if (this.verifyOutcome === 'ok' && f) f.verified = true;
    return Promise.resolve(
      this.out(f ? this.verifyOutcome : 'rejected', undefined),
    );
  }
  removeFactor(subject: string, factorId: string) {
    this.factors.set(
      subject,
      (this.factors.get(subject) ?? []).filter((f) => f.factorId !== factorId),
    );
    return Promise.resolve(this.out('ok', undefined));
  }
  verifyIdentityProof(_s: string, _p: string, proof: string) {
    return Promise.resolve(
      proof.startsWith('valid:')
        ? this.out('ok', { providerSubject: proof.slice(6) })
        : this.out<{ providerSubject: string }>('rejected', {
            providerSubject: '',
          }),
    );
  }
}

/** Minimal Prisma double: $transaction runs the callback with itself. */
export function prismaDouble(extra: Record<string, unknown> = {}): {
  queries: string[];
  db: Record<string, unknown>;
} {
  const queries: string[] = [];
  const db: Record<string, unknown> = {
    queries,
    $queryRaw: (sql: { sql?: string; strings?: string[] }) => {
      const text = sql.sql ?? (sql.strings ?? []).join('?');
      queries.push(text);
      // FR-004: auth_mfa_elevate answers one boolean row (session elevated).
      if (text.includes('auth_mfa_elevate('))
        return Promise.resolve([{ ok: true }]);
      return Promise.resolve([{ epoch: 1 }]);
    },
    ...extra,
  };
  db.$transaction = (fn: (tx: unknown) => unknown) => Promise.resolve(fn(db));
  return { queries, db };
}
