import { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Private identity access for the identity ceremonies (INV-SEC-030): a
 * read-only directory over the provider's own account rows and a narrow write
 * port over the provider's admin API. Neither is a public account-discovery
 * API: callers receive only a typed, minimal account view and map every
 * absence, ambiguity and ineligibility to the same outward answer.
 */
export interface CeremonyAccount {
  id: string;
  /** Lower-cased address as the provider stores it. */
  email: string;
  emailConfirmedAt: Date | null;
  /** `invitation_id` this ceremony stamped (server-only app metadata) when it created the account. */
  invitationMarker: string | null;
  /** profiles.status, or null while no profile exists (invited, not yet accepted). */
  profileStatus: string | null;
}

export interface CeremonyIdentityDirectory {
  /** Exactly one eligible account, else null (unknown, ambiguous or ineligible alike). */
  findByEmail(email: string): Promise<CeremonyAccount | null>;
  findById(userId: string): Promise<CeremonyAccount | null>;
}

export interface CeremonyCreateInput {
  email: string;
  password: string | null;
  confirmEmail: boolean;
  /** Browser-writable profile metadata; never an authority. */
  userMetadata: Record<string, unknown>;
  /** Server-only metadata (the invitation marker lives here, where no client can forge it). */
  appMetadata: Record<string, unknown>;
}
export type CeremonyCreateOutcome =
  | { outcome: 'created'; userId: string }
  | { outcome: 'exists' | 'rejected' | 'unavailable' };
/** `rejected`: the provider definitively refused the password and changed nothing. */
export type CeremonyPasswordOutcome = 'ok' | 'rejected' | 'unavailable';

export interface CeremonyIdentityAdmin {
  createUser(input: CeremonyCreateInput): Promise<CeremonyCreateOutcome>;
  setPassword(
    userId: string,
    password: string,
    confirmEmail: boolean,
  ): Promise<CeremonyPasswordOutcome>;
  deleteUser(userId: string): Promise<boolean>;
}

/** Statuses that must never receive a credential link (mirrors SupabaseStrategy). */
const DISABLED_PROFILE_STATUSES = new Set([
  'suspended',
  'archived',
  'disabled',
]);

interface AccountRow {
  id: string;
  email: string | null;
  email_confirmed_at: unknown;
  raw_app_meta_data: unknown;
}

function marker(meta: unknown): string | null {
  if (meta === null || typeof meta !== 'object' || Array.isArray(meta))
    return null;
  const value = (meta as Record<string, unknown>).invitation_id;
  return typeof value === 'string' ? value : null;
}

export class PrismaCeremonyIdentityDirectory implements CeremonyIdentityDirectory {
  constructor(
    private readonly db: Pick<PrismaService, '$queryRaw' | 'profiles'>,
  ) {}

  private async resolve(rows: AccountRow[]): Promise<CeremonyAccount | null> {
    if (!Array.isArray(rows) || rows.length !== 1) return null;
    const row = rows[0];
    if (typeof row.email !== 'string' || row.email.length === 0) return null;
    const profile = await this.db.profiles.findUnique({
      where: { id: row.id },
      select: { status: true },
    });
    const profileStatus = profile?.status ?? null;
    if (profileStatus !== null && DISABLED_PROFILE_STATUSES.has(profileStatus))
      return null;
    const confirmed = row.email_confirmed_at;
    return {
      id: row.id,
      email: row.email.toLowerCase(),
      emailConfirmedAt:
        confirmed instanceof Date && Number.isFinite(confirmed.getTime())
          ? confirmed
          : null,
      invitationMarker: marker(row.raw_app_meta_data),
      profileStatus,
    };
  }

  // Literal lower-case equality, never ILIKE: `_` and `%` in real addresses are data.
  findByEmail(email: string): Promise<CeremonyAccount | null> {
    return this.db
      .$queryRaw<AccountRow[]>(
        Prisma.sql`SELECT id, email, email_confirmed_at, raw_app_meta_data
          FROM auth.users WHERE lower(email) = lower(${email}::text)
            AND deleted_at IS NULL AND is_anonymous = false AND is_sso_user = false
            AND (banned_until IS NULL OR banned_until <= now()) LIMIT 2`,
      )
      .then((rows) => this.resolve(rows));
  }

  findById(userId: string): Promise<CeremonyAccount | null> {
    return this.db
      .$queryRaw<AccountRow[]>(
        Prisma.sql`SELECT id, email, email_confirmed_at, raw_app_meta_data
          FROM auth.users WHERE id = ${userId}::uuid
            AND deleted_at IS NULL AND is_anonymous = false AND is_sso_user = false
            AND (banned_until IS NULL OR banned_until <= now()) LIMIT 2`,
      )
      .then((rows) => this.resolve(rows));
  }
}

interface ProviderFailure {
  status?: number;
  code?: string;
}
const EXISTS_CODES = new Set(['email_exists', 'user_already_exists']);

/** The supabase-js admin API behind the narrow write port. It resolves `{ error }`; it never throws on API failure. */
export class SupabaseCeremonyIdentityAdmin implements CeremonyIdentityAdmin {
  constructor(private readonly client: SupabaseClient) {}

  async createUser(input: CeremonyCreateInput): Promise<CeremonyCreateOutcome> {
    try {
      const { data, error } = await this.client.auth.admin.createUser({
        email: input.email,
        ...(input.password === null ? {} : { password: input.password }),
        email_confirm: input.confirmEmail,
        user_metadata: input.userMetadata,
        app_metadata: input.appMetadata,
      });
      if (!error && typeof data?.user?.id === 'string')
        return { outcome: 'created', userId: data.user.id };
      const failure = (error ?? {}) as ProviderFailure;
      if (failure.code && EXISTS_CODES.has(failure.code))
        return { outcome: 'exists' };
      return {
        outcome:
          failure.status === 400 || failure.status === 422
            ? 'rejected'
            : 'unavailable',
      };
    } catch {
      return { outcome: 'unavailable' };
    }
  }

  async setPassword(
    userId: string,
    password: string,
    confirmEmail: boolean,
  ): Promise<CeremonyPasswordOutcome> {
    try {
      const { error } = await this.client.auth.admin.updateUserById(userId, {
        password,
        ...(confirmEmail ? { email_confirm: true } : {}),
      });
      if (!error) return 'ok';
      const status = (error as ProviderFailure).status;
      // Only a validation refusal proves nothing changed; any other failure is
      // an unknown outcome and the caller must treat it as such.
      return status === 400 || status === 422 ? 'rejected' : 'unavailable';
    } catch {
      return 'unavailable';
    }
  }

  async deleteUser(userId: string): Promise<boolean> {
    try {
      const result = await this.client.auth.admin.deleteUser(userId);
      return !!result && result.error === null;
    } catch {
      return false;
    }
  }
}
