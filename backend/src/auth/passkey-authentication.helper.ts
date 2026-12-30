import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import { generateAuthenticationOptions } from '@simplewebauthn/server';
import type { PrismaService } from '../prisma/prisma.service';
import { DISABLED_PROFILE_STATUSES } from './account-access-status';
import type { RateLimitService } from '../cache/rate-limit.service';
import type { EncryptionService } from '../common/encryption.service';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import type {
  PasskeyAuthenticationOptionsDto,
  VerifyPasskeyAuthenticationDto,
} from './dto/passkey.dto';
import type { PasskeyRelyingPartyConfig } from './passkey-config.helper';
import {
  passkeyOperationDigest,
  safeEqualBase64Url,
  sensitiveIdentifierDigest,
  storedCredentialPublicKey,
} from './passkey-crypto.helper';
import { exactInsensitive } from '../common/exact-identifier.helper';
import { verifyBoundPasskeyAuthentication } from './passkey-verification.helper';
import { loadPasskeyCredentialInventory } from './passkey-credential-inventory.helper';
import { normalizeBudgetIdentifier } from '../common/session-custody/budget-identifier.helper';

const CEREMONY_TTL_MS = 5 * 60_000;
const EXCHANGE_RECEIPT_TTL_MS = 10 * 60_000;
const EXCHANGE_LEASE_MS = 30_000;
const DISABLED = new Set(['locked', ...DISABLED_PROFILE_STATUSES]);
const PASSKEY_SCHEMA_MIGRATION = PENDING_MIGRATION.CANONICAL_PASSKEY_CEREMONIES;
const PASSKEY_SCHEMA_FEATURE = 'Canonical passkey ceremonies';

type Dependencies = {
  prisma: PrismaService;
  rateLimit: RateLimitService;
  encryption: EncryptionService;
  provider: SupabaseClient;
  rp: PasskeyRelyingPartyConfig;
};

/** The passkey identifier budget key; email folds through the INV-SEC-106 normaliser. */
export function passkeyBudgetIdentifier(
  input: PasskeyAuthenticationOptionsDto,
): string {
  if (input.email && input.userId) {
    throw new BadRequestException('Provide one passkey identifier');
  }
  if (input.email) return `email:${normalizeBudgetIdentifier(input.email)}`;
  if (input.userId) return `user:${input.userId.toLowerCase()}`;
  throw new BadRequestException('A passkey identifier is required');
}

function activeProfile(profile: { status: string | null } | null): boolean {
  return Boolean(
    profile && !DISABLED.has((profile.status ?? '').toLowerCase()),
  );
}

async function reserveAttemptBudget(
  dependencies: Dependencies,
  identifier: string,
  network: string,
) {
  const identifierHash = sensitiveIdentifierDigest(
    'passkey-identifier',
    identifier,
  );
  const networkHash = sensitiveIdentifierDigest('passkey-network', network);
  const identifierBudget = await dependencies.rateLimit.check(
    `passkey-auth-identifier:${identifierHash}`,
    10,
    5 * 60,
  );
  const networkBudget = await dependencies.rateLimit.check(
    `passkey-auth-network:${networkHash}`,
    50,
    5 * 60,
  );
  if (!identifierBudget.allowed || !networkBudget.allowed) {
    throw new HttpException(
      'Passkey authentication is temporarily unavailable',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
  return { identifierHash, networkHash };
}

export async function beginPasskeyAuthentication(
  dependencies: Dependencies,
  input: PasskeyAuthenticationOptionsDto,
  network: string,
) {
  const identifier = passkeyBudgetIdentifier(input);
  const hashes = await reserveAttemptBudget(dependencies, identifier, network);
  let profile: {
    id: string;
    tenant_id: string | null;
    status: string | null;
  } | null = null;
  try {
    if (input.email) {
      const matches = await dependencies.prisma.profiles.findMany({
        where: {
          email: exactInsensitive(input.email.trim().toLowerCase()),
        },
        select: { id: true, tenant_id: true, status: true },
        take: 2,
      });
      profile = matches.length === 1 ? matches[0] : null;
    } else {
      profile = await dependencies.prisma.profiles.findUnique({
        where: { id: input.userId! },
        select: { id: true, tenant_id: true, status: true },
      });
    }
    if (activeProfile(profile) && profile?.tenant_id) {
      const tenant = await dependencies.prisma.tenants.findUnique({
        where: { id: profile.tenant_id },
        select: { status: true, is_active: true },
      });
      if (
        !tenant ||
        tenant.is_active === false ||
        ['decommissioned', 'suspended', 'cancelled', 'terminated'].includes(
          tenant.status.toLowerCase(),
        )
      )
        profile = null;
    }
  } catch {
    throw new ServiceUnavailableException(
      'Passkey account lookup is unavailable',
    );
  }

  let credentials: Array<{
    credential_id: string;
    transports: string[];
  }> = [];
  if (activeProfile(profile)) {
    credentials = await loadPasskeyCredentialInventory(
      dependencies.prisma,
      profile!.id,
      profile!.tenant_id,
    );
  }
  // Unknown, disabled, ambiguous, and credential-less identifiers all persist
  // an ownerless ceremony and return the exact same options.
  // Feature 40 FR-009 (BP-UX-ERROR-RECOVERY-001): `allowCredentials` is ALWAYS
  // empty. Listing the account's credential ids disclosed that the account
  // exists (and how many passkeys it holds) to any caller who knew an email.
  // Every passkey is registered as a discoverable credential (residentKey
  // 'required'), so the authenticator offers it without a server-sent list;
  // the ceremony owner stays bound server-side and verify still requires a
  // credential of that owner.
  const owner = credentials.length > 0 ? profile : null;
  const publicKey = await generateAuthenticationOptions({
    rpID: dependencies.rp.rpId,
    allowCredentials: [],
    userVerification: 'required',
    timeout: 60_000,
  });
  const ceremony = await requireAppliedSchema(
    PASSKEY_SCHEMA_FEATURE,
    PASSKEY_SCHEMA_MIGRATION,
    () =>
      dependencies.prisma.webauthn_ceremonies.create({
        data: {
          kind: 'authentication',
          user_id: owner?.id ?? null,
          tenant_id: owner?.tenant_id ?? null,
          challenge: publicKey.challenge,
          identifier_hash: hashes.identifierHash,
          network_hash: hashes.networkHash,
          expires_at: new Date(Date.now() + CEREMONY_TTL_MS),
        },
        select: { id: true },
      }),
  );
  return { ceremonyId: ceremony.id, options: { publicKey } };
}

async function requireLiveExchangePrincipal(
  dependencies: Dependencies,
  userId: string,
  tenantId: string | null,
) {
  let profile;
  let tenant: { status: string; is_active: boolean | null } | null = null;
  try {
    profile = await dependencies.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true, email: true, status: true, tenant_id: true },
    });
    if (tenantId) {
      tenant = await dependencies.prisma.tenants.findUnique({
        where: { id: tenantId },
        select: { status: true, is_active: true },
      });
    }
  } catch {
    throw new ServiceUnavailableException(
      'Passkey account verification is unavailable',
    );
  }
  if (
    !activeProfile(profile) ||
    !profile?.email ||
    profile.tenant_id !== tenantId ||
    (tenantId !== null &&
      (!tenant ||
        tenant.is_active === false ||
        ['decommissioned', 'suspended', 'cancelled', 'terminated'].includes(
          tenant.status.toLowerCase(),
        )))
  )
    throw new UnauthorizedException('Passkey authentication failed');
  return profile;
}

async function claimAndIssueExchange(options: {
  dependencies: Dependencies;
  ceremonyId: string;
  userId: string;
  tenantId: string | null;
  credentialId: string;
  digest: string;
}) {
  const now = new Date();
  const owner = globalThis.crypto.randomUUID();
  const claim = await requireAppliedSchema(
    PASSKEY_SCHEMA_FEATURE,
    PASSKEY_SCHEMA_MIGRATION,
    () =>
      options.dependencies.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{
            state: string;
            operation_digest: string | null;
            credential_id: string | null;
            exchange_token_ciphertext: string | null;
            exchange_lease_until: Date | null;
            expires_at: Date;
          }>
        >(Prisma.sql`
          SELECT state, operation_digest, credential_id,
                 exchange_token_ciphertext, exchange_lease_until, expires_at
          FROM public.webauthn_ceremonies
          WHERE id = ${options.ceremonyId}::uuid
            AND kind = 'authentication'
            AND user_id = ${options.userId}::uuid
            AND tenant_id IS NOT DISTINCT FROM ${options.tenantId}::uuid
          FOR UPDATE
        `);
        const ceremony = rows[0];
        if (
          !ceremony ||
          ceremony.operation_digest !== options.digest ||
          ceremony.credential_id !== options.credentialId ||
          ceremony.expires_at <= now
        )
          throw new UnauthorizedException('Passkey authentication failed');
        if (ceremony.state === 'complete') {
          if (!ceremony.exchange_token_ciphertext) {
            throw new ServiceUnavailableException(
              'Passkey session exchange is unavailable',
            );
          }
          return { ciphertext: ceremony.exchange_token_ciphertext };
        }
        if (
          ceremony.state === 'exchange_issuing' &&
          ceremony.exchange_lease_until &&
          ceremony.exchange_lease_until > now
        ) {
          throw new ConflictException(
            'Passkey session exchange is already in progress',
          );
        }
        if (
          !['assertion_verified', 'exchange_issuing'].includes(ceremony.state)
        ) {
          throw new UnauthorizedException('Passkey authentication failed');
        }
        await tx.webauthn_ceremonies.update({
          where: {
            id: options.ceremonyId,
            kind: 'authentication',
            user_id: options.userId,
            tenant_id: options.tenantId,
          },
          data: {
            state: 'exchange_issuing',
            exchange_owner: owner,
            exchange_lease_until: new Date(Date.now() + EXCHANGE_LEASE_MS),
          },
        });
        return { ciphertext: null };
      }),
  );
  if (claim.ciphertext) {
    return options.dependencies.encryption.decrypt(claim.ciphertext);
  }

  const profile = await requireLiveExchangePrincipal(
    options.dependencies,
    options.userId,
    options.tenantId,
  );
  let tokenHash: string | undefined;
  try {
    const result = await options.dependencies.provider.auth.admin.generateLink({
      type: 'magiclink',
      email: profile.email!,
    });
    tokenHash = result.data?.properties?.hashed_token;
    if (result.error || !tokenHash)
      throw new Error('provider rejected exchange');
  } catch {
    throw new ServiceUnavailableException(
      'Passkey session exchange is unavailable',
    );
  }
  const ciphertext = options.dependencies.encryption.encrypt(tokenHash);
  const completed = await requireAppliedSchema(
    PASSKEY_SCHEMA_FEATURE,
    PASSKEY_SCHEMA_MIGRATION,
    () =>
      options.dependencies.prisma.webauthn_ceremonies.updateMany({
        where: {
          id: options.ceremonyId,
          kind: 'authentication',
          user_id: options.userId,
          tenant_id: options.tenantId,
          state: 'exchange_issuing',
          exchange_owner: owner,
          operation_digest: options.digest,
          credential_id: options.credentialId,
        },
        data: {
          state: 'complete',
          exchange_token_ciphertext: ciphertext,
          exchange_owner: null,
          exchange_lease_until: null,
          completed_at: new Date(),
          expires_at: new Date(Date.now() + EXCHANGE_RECEIPT_TTL_MS),
        },
      }),
  );
  if (completed.count !== 1) {
    throw new ServiceUnavailableException(
      'Passkey session exchange is unavailable',
    );
  }
  return tokenHash;
}

export async function finishPasskeyAuthentication(
  dependencies: Dependencies,
  input: VerifyPasskeyAuthenticationDto,
) {
  const digest = passkeyOperationDigest('authentication', input);
  const ceremony = await requireAppliedSchema(
    PASSKEY_SCHEMA_FEATURE,
    PASSKEY_SCHEMA_MIGRATION,
    () =>
      dependencies.prisma.webauthn_ceremonies.findFirst({
        where: { id: input.ceremonyId, kind: 'authentication' },
      }),
  );
  if (!ceremony || !ceremony.user_id || ceremony.expires_at <= new Date()) {
    throw new UnauthorizedException('Passkey authentication failed');
  }
  if (ceremony.state !== 'pending') {
    if (
      !['assertion_verified', 'exchange_issuing', 'complete'].includes(
        ceremony.state,
      ) ||
      ceremony.operation_digest !== digest ||
      ceremony.credential_id !== input.credentialId
    )
      throw new ConflictException('Passkey ceremony has already been consumed');
    await requireLiveExchangePrincipal(
      dependencies,
      ceremony.user_id,
      ceremony.tenant_id,
    );
    const tokenHash = await claimAndIssueExchange({
      dependencies,
      ceremonyId: ceremony.id,
      userId: ceremony.user_id,
      tenantId: ceremony.tenant_id,
      credentialId: input.credentialId,
      digest,
    });
    return {
      assertionVerified: true,
      exchangeTokenHash: tokenHash,
      exchangeType: 'magiclink' as const,
    };
  }

  const credential = await requireAppliedSchema(
    PASSKEY_SCHEMA_FEATURE,
    PASSKEY_SCHEMA_MIGRATION,
    () =>
      dependencies.prisma.webauthn_credentials.findFirst({
        where: {
          credential_id: input.credentialId,
          user_id: ceremony.user_id!,
          tenant_id: ceremony.tenant_id,
        },
      }),
  );
  if (
    !credential ||
    (input.userHandle &&
      !safeEqualBase64Url(input.userHandle, credential.user_handle))
  ) {
    throw new UnauthorizedException('Passkey authentication failed');
  }
  const storedCounter = Number(credential.counter);
  if (!Number.isSafeInteger(storedCounter) || storedCounter < 0) {
    throw new ServiceUnavailableException('Stored passkey state is invalid');
  }
  const authenticationInfo = await verifyBoundPasskeyAuthentication({
    input,
    expectedChallenge: ceremony.challenge,
    rp: dependencies.rp,
    credential: {
      id: credential.credential_id,
      publicKey: storedCredentialPublicKey(credential),
      counter: storedCounter,
      transports: credential.transports,
    },
  });
  if (!authenticationInfo) {
    throw new UnauthorizedException('Passkey authentication failed');
  }
  const newCounter = authenticationInfo.newCounter;
  await requireAppliedSchema(
    PASSKEY_SCHEMA_FEATURE,
    PASSKEY_SCHEMA_MIGRATION,
    () =>
      dependencies.prisma.$transaction(
        async (tx) => {
          const rows = await tx.$queryRaw<
            Array<{ state: string; expires_at: Date; counter: bigint }>
          >(Prisma.sql`
        SELECT ceremony.state, ceremony.expires_at, credential.counter
        FROM public.webauthn_ceremonies ceremony
        JOIN public.webauthn_credentials credential
          ON credential.id = ${credential.id}::uuid
         AND credential.user_id = ceremony.user_id
         AND credential.tenant_id IS NOT DISTINCT FROM ceremony.tenant_id
        WHERE ceremony.id = ${ceremony.id}::uuid
          AND ceremony.kind = 'authentication'
          AND ceremony.user_id = ${ceremony.user_id}::uuid
          AND ceremony.tenant_id IS NOT DISTINCT FROM ${ceremony.tenant_id}::uuid
        FOR UPDATE OF ceremony, credential
      `);
          const locked = rows[0];
          if (
            !locked ||
            locked.state !== 'pending' ||
            locked.expires_at <= new Date() ||
            locked.counter !== credential.counter
          )
            throw new ConflictException(
              'Passkey ceremony has already been consumed',
            );
          const advanced = await tx.webauthn_credentials.updateMany({
            where: {
              id: credential.id,
              user_id: ceremony.user_id!,
              tenant_id: ceremony.tenant_id,
              counter: credential.counter,
            },
            data: {
              counter: BigInt(newCounter),
              last_used_at: new Date(),
              device_type: authenticationInfo.credentialDeviceType,
              backed_up: authenticationInfo.credentialBackedUp,
            },
          });
          if (advanced.count !== 1) {
            throw new ConflictException(
              'Concurrent passkey assertion detected',
            );
          }
          const consumed = await tx.webauthn_ceremonies.updateMany({
            where: {
              id: ceremony.id,
              kind: 'authentication',
              user_id: ceremony.user_id!,
              tenant_id: ceremony.tenant_id,
              state: 'pending',
            },
            data: {
              state: 'assertion_verified',
              operation_digest: digest,
              credential_id: credential.credential_id,
            },
          });
          if (consumed.count !== 1) {
            throw new ConflictException(
              'Passkey ceremony has already been consumed',
            );
          }
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
  );
  const tokenHash = await claimAndIssueExchange({
    dependencies,
    ceremonyId: ceremony.id,
    userId: ceremony.user_id,
    tenantId: ceremony.tenant_id,
    credentialId: credential.credential_id,
    digest,
  });
  return {
    assertionVerified: true,
    exchangeTokenHash: tokenHash,
    exchangeType: 'magiclink' as const,
  };
}
