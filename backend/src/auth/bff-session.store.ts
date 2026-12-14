import { UnauthorizedException } from '@nestjs/common';
import { Prisma, type bff_sessions } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { BffRefreshFamilyFence } from './bff-refresh-family.helper';
import { preprincipalUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
  isMissingSchemaError,
} from '../common/pending-schema.helper';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
  type BffProviderCredentials,
} from './bff-session-crypto.helper';

const denied = () => new UnauthorizedException('BFF session is unavailable');
const unavailable = () => preprincipalUnavailable('session_store_unavailable');

export interface BffSessionMaterial {
  binding: BffCredentialBinding;
  credentials: BffProviderCredentials;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
}
export interface BffRefreshClaim extends BffSessionMaterial {
  attemptId: string;
}
export type BffIdentityScope = Pick<
  BffCredentialBinding,
  'userId' | 'scope' | 'tenantId'
>;

/** Private custody adapter, not a principal or HTTP response. Never serialize its material. */
export class BffSessionStore {
  constructor(
    private readonly db: Pick<PrismaService, '$queryRaw'>,
    private readonly crypto: BffSessionCrypto,
    private readonly providerSignOut?: (
      accessToken: string,
      userId: string,
    ) => Promise<void>,
  ) {}

  private async query<T>(sql: Prisma.Sql): Promise<T> {
    try {
      return await this.db.$queryRaw<T>(sql);
    } catch (error) {
      // requireAppliedSchema wraps each RPC call and converts missing-schema
      // errors; here we pass the original through so it is caught upstream.
      // Every other database error is still converted to the redacted 503.
      if (isMissingSchemaError(error)) throw error;
      // Database errors may include query arguments. Never expose their details.
      throw unavailable();
    }
  }

  private digest(handle: string): string {
    try {
      return this.crypto.digestHandle(handle);
    } catch {
      throw denied();
    }
  }

  private accepted(rows: Array<{ ok: boolean }>): boolean {
    if (
      !Array.isArray(rows) ||
      rows.length !== 1 ||
      typeof rows[0]?.ok !== 'boolean'
    )
      throw unavailable();
    return rows[0].ok;
  }

  private material(
    rows: bff_sessions[],
    digest: string,
    state: 'ACTIVE' | 'REFRESHING',
    attemptId?: string,
  ): BffSessionMaterial {
    if (!Array.isArray(rows) || rows.length !== 1) throw denied();
    const row = rows[0];
    if (
      !row ||
      row.handle_hash !== digest ||
      row.state !== state ||
      !row.credential_envelope ||
      !(row.idle_expires_at instanceof Date) ||
      !(row.absolute_expires_at instanceof Date) ||
      !Number.isFinite(row.idle_expires_at.getTime()) ||
      !Number.isFinite(row.absolute_expires_at.getTime()) ||
      row.idle_expires_at > row.absolute_expires_at ||
      (state === 'REFRESHING' && row.refresh_attempt !== attemptId)
    )
      throw denied();
    const binding: BffCredentialBinding = {
      sessionId: row.id,
      userId: row.user_id,
      scope: row.scope as 'identity' | 'tenant',
      tenantId: row.tenant_id,
      generation: row.generation,
    };
    try {
      return {
        binding,
        credentials: this.crypto.decrypt(row.credential_envelope, binding),
        idleExpiresAt: new Date(row.idle_expires_at),
        absoluteExpiresAt: new Date(row.absolute_expires_at),
      };
    } catch {
      throw denied();
    }
  }

  async beginLogin(userId: string, expiresAt: Date): Promise<string> {
    return await requireAppliedSchema(
      'Web session storage',
      PENDING_MIGRATION.DURABLE_BFF_SESSIONS,
      async () => {
        const attemptId = randomUUID();
        const rows = await this.query<Array<{ epoch: number }>>(Prisma.sql`
        SELECT public.bff_begin_login(${userId}::uuid, ${attemptId}::uuid, ${expiresAt}::timestamptz) AS epoch`);
        if (
          !Array.isArray(rows) ||
          rows.length !== 1 ||
          !Number.isSafeInteger(rows[0]?.epoch) ||
          rows[0].epoch < 0
        )
          throw unavailable();
        return attemptId;
      },
    );
  }

  /**
   * The availability check an UNKNOWN address makes in place of `beginLogin`
   * (INV-SEC-082): same schema guard, same service_role RPC family, same
   * unavailable answer, but read-only and keyed to no account. A random digest
   * matches no session, so zero rows is the healthy answer.
   */
  async probeAvailable(): Promise<void> {
    await requireAppliedSchema(
      'Web session storage',
      PENDING_MIGRATION.DURABLE_BFF_SESSIONS,
      async () => {
        const rows = await this.query<unknown[]>(
          Prisma.sql`SELECT * FROM public.bff_read_session(${randomUUID()}::text)`,
        );
        if (!Array.isArray(rows)) throw unavailable();
      },
    );
  }

  async create(
    attemptId: string,
    scope: BffIdentityScope,
    credentials: BffProviderCredentials,
    idleExpiresAt: Date,
    absoluteExpiresAt: Date,
  ) {
    return await requireAppliedSchema(
      'Web session storage',
      PENDING_MIGRATION.DURABLE_BFF_SESSIONS,
      async () => {
        const binding = { ...scope, sessionId: randomUUID(), generation: 0 };
        const { handle, digest } = this.crypto.createHandle();
        const envelope = this.crypto.encrypt(credentials, binding);
        try {
          const rows = await this.query<Array<{ ok: boolean }>>(Prisma.sql`
          SELECT public.bff_create_session(${attemptId}::uuid, ${binding.userId}::uuid,
            ${binding.sessionId}::uuid, ${binding.scope}::text, ${binding.tenantId}::uuid,
            ${digest}::text, ${envelope}::text, ${idleExpiresAt}::timestamptz,
            ${absoluteExpiresAt}::timestamptz) AS ok`);
          if (!this.accepted(rows)) throw denied();
          return { handle, binding };
        } catch (error) {
          // A commit can precede a lost/malformed acknowledgement. The caller has
          // not received the generated handle, so this adapter owns cleanup.
          await this.revoke(handle).catch(() => undefined);
          throw error;
        }
      },
    );
  }

  async load(handle: string): Promise<BffSessionMaterial> {
    return await requireAppliedSchema(
      'Web session storage',
      PENDING_MIGRATION.DURABLE_BFF_SESSIONS,
      async () => {
        const digest = this.digest(handle);
        const rows = await this.query<bff_sessions[]>(
          Prisma.sql`SELECT * FROM public.bff_read_session(${digest}::text)`,
        );
        return this.material(rows, digest, 'ACTIVE');
      },
    );
  }

  async claimRefresh(handle: string, deadline: Date): Promise<BffRefreshClaim> {
    return await requireAppliedSchema(
      'Web session storage',
      PENDING_MIGRATION.DURABLE_BFF_SESSIONS,
      async () => {
        const digest = this.digest(handle);
        const attemptId = randomUUID();
        const rows = await this.query<bff_sessions[]>(Prisma.sql`
        SELECT * FROM public.bff_claim_refresh(${digest}::text, ${attemptId}::uuid, ${deadline}::timestamptz)`);
        // If decoding fails, the durable claim remains fenced, never retried as ACTIVE.
        const claim = {
          ...this.material(rows, digest, 'REFRESHING', attemptId),
          attemptId,
        };
        await new BffRefreshFamilyFence(
          this.db,
          this.crypto,
          this.providerSignOut,
        ).consume(claim);
        return claim;
      },
    );
  }

  async finishRefresh(
    claim: BffRefreshClaim,
    credentials: BffProviderCredentials,
    idleExpiresAt: Date,
  ) {
    return await requireAppliedSchema(
      'Web session storage',
      PENDING_MIGRATION.DURABLE_BFF_SESSIONS,
      async () => {
        const binding = {
          ...claim.binding,
          generation: claim.binding.generation + 1,
        };
        const { handle, digest } = this.crypto.createHandle();
        const envelope = this.crypto.encrypt(credentials, binding);
        const rows = await this.query<Array<{ ok: boolean }>>(Prisma.sql`
        SELECT public.bff_finish_refresh(${binding.sessionId}::uuid, ${binding.userId}::uuid,
          ${claim.attemptId}::uuid, ${claim.binding.generation}::integer, ${digest}::text,
          ${envelope}::text, ${idleExpiresAt}::timestamptz) AS ok`);
        if (!this.accepted(rows)) throw denied();
        return { handle, binding };
      },
    );
  }

  async failRefresh(claim: BffRefreshClaim): Promise<boolean> {
    return await requireAppliedSchema(
      'Web session storage',
      PENDING_MIGRATION.DURABLE_BFF_SESSIONS,
      async () => {
        const { binding, attemptId } = claim;
        return this.accepted(
          await this.query(Prisma.sql`
          SELECT public.bff_fail_refresh(${binding.sessionId}::uuid, ${binding.userId}::uuid,
            ${attemptId}::uuid, ${binding.generation}::integer) AS ok`),
        );
      },
    );
  }

  async revoke(handle: string): Promise<boolean> {
    return await requireAppliedSchema(
      'Web session storage',
      PENDING_MIGRATION.DURABLE_BFF_SESSIONS,
      async () => {
        const digest = this.digest(handle);
        return this.accepted(
          await this.query(
            Prisma.sql`SELECT public.bff_revoke_session(${digest}::text) AS ok`,
          ),
        );
      },
    );
  }

  async revokeAll(verifiedUserId: string): Promise<void> {
    return await requireAppliedSchema(
      'Web session storage',
      PENDING_MIGRATION.DURABLE_BFF_SESSIONS,
      async () => {
        const rows = await this.query<Array<{ epoch: number }>>(
          Prisma.sql`SELECT public.bff_revoke_all(${verifiedUserId}::uuid) AS epoch`,
        );
        if (
          !Array.isArray(rows) ||
          rows.length !== 1 ||
          !Number.isSafeInteger(rows[0]?.epoch) ||
          rows[0].epoch < 1
        )
          throw unavailable();
      },
    );
  }
}
