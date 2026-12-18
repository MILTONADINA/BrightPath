import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { generateRegistrationOptions } from '@simplewebauthn/server';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  PasskeyRegistrationOptionsDto,
  VerifyPasskeyRegistrationDto,
} from './dto/passkey.dto';
import type { PasskeyRelyingPartyConfig } from './passkey-config.helper';
import {
  bytesBase64Url,
  base64UrlBytes,
  opaqueUserHandle,
  passkeyOperationDigest,
  sensitiveIdentifierDigest,
  stableCredentialLabel,
} from './passkey-crypto.helper';
import { verifyBoundPasskeyRegistration } from './passkey-verification.helper';
import { loadPasskeyCredentialInventory } from './passkey-credential-inventory.helper';

const CEREMONY_TTL_MS = 5 * 60_000;
const RECEIPT_TTL_MS = 24 * 60 * 60_000;
const PASSKEY_SCHEMA_MIGRATION = PENDING_MIGRATION.CANONICAL_PASSKEY_CEREMONIES;
const PASSKEY_SCHEMA_FEATURE = 'Canonical passkey ceremonies';

interface RegistrationActor {
  userId: string;
  tenantId: string | null;
  email?: string;
}

function sameTenant(tenantId: string | null) {
  return tenantId === null ? null : tenantId;
}

async function requireRegistrationProfile(
  prisma: PrismaService,
  actor: RegistrationActor,
) {
  const profile = await prisma.profiles.findFirst({
    where: { id: actor.userId, tenant_id: sameTenant(actor.tenantId) },
    select: { id: true, email: true, full_name: true, status: true },
  });
  if (
    !profile ||
    ['locked', 'suspended', 'archived', 'disabled'].includes(
      profile.status ?? '',
    )
  ) {
    throw new ForbiddenException('Passkey registration is not available');
  }
  return profile;
}

export async function beginPasskeyRegistration(options: {
  prisma: PrismaService;
  actor: RegistrationActor;
  input: PasskeyRegistrationOptionsDto;
  network: string;
  rp: PasskeyRelyingPartyConfig;
}) {
  const profile = await requireRegistrationProfile(
    options.prisma,
    options.actor,
  );
  const generatedHandle = opaqueUserHandle();
  const handle = await requireAppliedSchema(
    PASSKEY_SCHEMA_FEATURE,
    PASSKEY_SCHEMA_MIGRATION,
    () =>
      options.prisma.webauthn_user_handles.upsert({
        where: { user_id: options.actor.userId },
        create: {
          user_id: options.actor.userId,
          tenant_id: options.actor.tenantId,
          user_handle: generatedHandle,
        },
        update: { tenant_id: options.actor.tenantId, updated_at: new Date() },
        select: { user_handle: true },
      }),
  );
  const credentials = await loadPasskeyCredentialInventory(
    options.prisma,
    options.actor.userId,
    options.actor.tenantId,
  );
  const publicKey = await generateRegistrationOptions({
    rpName: options.rp.rpName,
    rpID: options.rp.rpId,
    userID: base64UrlBytes(handle.user_handle),
    userName: profile.email || options.actor.email || options.actor.userId,
    userDisplayName: profile.full_name || profile.email || 'BrightPath user',
    attestationType: 'none',
    supportedAlgorithmIDs: [-7, -257],
    authenticatorSelection: {
      residentKey: 'required',
      requireResidentKey: true,
      userVerification: 'required',
    },
    excludeCredentials: credentials.map((credential) => ({
      id: credential.credential_id,
      transports: credential.transports,
    })),
    timeout: 60_000,
  });
  const ceremony = await requireAppliedSchema(
    PASSKEY_SCHEMA_FEATURE,
    PASSKEY_SCHEMA_MIGRATION,
    () =>
      options.prisma.webauthn_ceremonies.create({
        data: {
          kind: 'registration',
          user_id: options.actor.userId,
          tenant_id: options.actor.tenantId,
          challenge: publicKey.challenge,
          user_handle: handle.user_handle,
          credential_name: stableCredentialLabel(options.input.name),
          network_hash: sensitiveIdentifierDigest(
            'passkey-network',
            options.network,
          ),
          expires_at: new Date(Date.now() + CEREMONY_TTL_MS),
        },
        select: { id: true },
      }),
  );
  return { ceremonyId: ceremony.id, options: { publicKey } };
}

async function recoverCompletedRegistration(options: {
  prisma: PrismaService;
  actor: RegistrationActor;
  input: VerifyPasskeyRegistrationDto;
  digest: string;
}) {
  const ceremony = await requireAppliedSchema(
    PASSKEY_SCHEMA_FEATURE,
    PASSKEY_SCHEMA_MIGRATION,
    () =>
      options.prisma.webauthn_ceremonies.findFirst({
        where: {
          id: options.input.ceremonyId,
          kind: 'registration',
          user_id: options.actor.userId,
          tenant_id: sameTenant(options.actor.tenantId),
        },
      }),
  );
  if (!ceremony) throw new BadRequestException('Invalid passkey ceremony');
  if (ceremony.state !== 'complete') return { ceremony, recovered: false };
  if (
    ceremony.expires_at <= new Date() ||
    ceremony.operation_digest !== options.digest ||
    ceremony.credential_id !== options.input.credentialId
  ) {
    throw new ConflictException('Passkey ceremony has already been consumed');
  }
  const credential = await options.prisma.webauthn_credentials.findFirst({
    where: {
      credential_id: options.input.credentialId,
      user_id: options.actor.userId,
      tenant_id: sameTenant(options.actor.tenantId),
    },
    select: { credential_id: true },
  });
  if (!credential) {
    throw new ConflictException('Registered passkey is no longer available');
  }
  return { ceremony, recovered: true };
}

export async function finishPasskeyRegistration(options: {
  prisma: PrismaService;
  actor: RegistrationActor;
  input: VerifyPasskeyRegistrationDto;
  rp: PasskeyRelyingPartyConfig;
}) {
  const digest = passkeyOperationDigest('registration', options.input);
  const initial = await recoverCompletedRegistration({ ...options, digest });
  if (initial.recovered) {
    return {
      success: true,
      credentialId: options.input.credentialId,
      recovered: true,
    };
  }
  if (
    initial.ceremony.state !== 'pending' ||
    initial.ceremony.expires_at <= new Date()
  ) {
    throw new BadRequestException('Invalid or expired passkey ceremony');
  }

  const info = await verifyBoundPasskeyRegistration({
    input: options.input,
    expectedChallenge: initial.ceremony.challenge,
    rp: options.rp,
  });
  if (!info) {
    throw new BadRequestException('Passkey attestation verification failed');
  }

  try {
    const outcome = await requireAppliedSchema(
      PASSKEY_SCHEMA_FEATURE,
      PASSKEY_SCHEMA_MIGRATION,
      () =>
        options.prisma.$transaction(
          async (tx) => {
            const rows = await tx.$queryRaw<
              Array<{
                state: string;
                challenge: string;
                user_handle: string | null;
                credential_name: string | null;
                operation_digest: string | null;
                credential_id: string | null;
                expires_at: Date;
              }>
            >(Prisma.sql`
          SELECT state, challenge, user_handle, credential_name, operation_digest,
                 credential_id, expires_at
          FROM public.webauthn_ceremonies
          WHERE id = ${options.input.ceremonyId}::uuid
            AND kind = 'registration'
            AND user_id = ${options.actor.userId}::uuid
            AND tenant_id IS NOT DISTINCT FROM ${options.actor.tenantId}::uuid
          FOR UPDATE
        `);
            const ceremony = rows[0];
            if (!ceremony)
              throw new BadRequestException('Invalid passkey ceremony');
            if (ceremony.state === 'complete') {
              if (
                ceremony.expires_at > new Date() &&
                ceremony.operation_digest === digest &&
                ceremony.credential_id === options.input.credentialId
              ) {
                const existing = await tx.webauthn_credentials.findFirst({
                  where: {
                    credential_id: options.input.credentialId,
                    user_id: options.actor.userId,
                    tenant_id: sameTenant(options.actor.tenantId),
                  },
                  select: { credential_id: true },
                });
                if (existing) return 'recovered' as const;
              }
              throw new ConflictException(
                'Passkey ceremony has already been consumed',
              );
            }
            if (
              ceremony.state !== 'pending' ||
              ceremony.expires_at <= new Date()
            ) {
              throw new BadRequestException(
                'Invalid or expired passkey ceremony',
              );
            }
            if (!ceremony.user_handle) {
              throw new ServiceUnavailableException(
                'Passkey ceremony is incomplete',
              );
            }
            if (ceremony.challenge !== initial.ceremony.challenge) {
              throw new ConflictException(
                'Passkey ceremony changed during verification',
              );
            }
            const credential = await tx.webauthn_credentials.create({
              data: {
                user_id: options.actor.userId,
                tenant_id: options.actor.tenantId,
                credential_id: options.input.credentialId,
                user_handle: ceremony.user_handle,
                public_key: bytesBase64Url(info.credential.publicKey),
                public_key_format: 'cose_v1',
                counter: BigInt(info.credential.counter),
                transports:
                  info.credential.transports ?? options.input.transports ?? [],
                name: stableCredentialLabel(
                  ceremony.credential_name ?? undefined,
                ),
                device_type: info.credentialDeviceType,
                backed_up: info.credentialBackedUp,
                aaguid: info.aaguid,
              },
            });
            await tx.webauthn_ceremonies.update({
              where: {
                id: options.input.ceremonyId,
                user_id: options.actor.userId,
                tenant_id: sameTenant(options.actor.tenantId),
              },
              data: {
                state: 'complete',
                operation_digest: digest,
                credential_id: credential.credential_id,
                completed_at: new Date(),
                expires_at: new Date(Date.now() + RECEIPT_TTL_MS),
              },
            });
            return 'created' as const;
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        ),
    );
    return {
      success: true,
      credentialId: options.input.credentialId,
      ...(outcome === 'recovered' ? { recovered: true } : {}),
    };
  } catch (error) {
    if (
      error instanceof BadRequestException ||
      error instanceof ConflictException ||
      error instanceof ServiceUnavailableException
    )
      throw error;
    if ((error as { code?: string }).code === 'P2002') {
      throw new ConflictException('Credential is already registered');
    }
    throw new ServiceUnavailableException(
      'Passkey registration could not be saved',
    );
  }
}
