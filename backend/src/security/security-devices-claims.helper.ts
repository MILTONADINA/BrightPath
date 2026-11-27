/**
 * Feature 80 FR-019 / US-80.5 (backend half): trusted-device client claims.
 *
 * A native client may send device-integrity, root/jailbreak, biometric
 * presence, distribution-channel or app-signature assertions alongside a
 * trusted-device registration or check. They are telemetry-class data only:
 *
 * - they are split off the request before any Prisma write or lookup, so no
 *   claim can reach trusted_devices or decide `isTrusted`;
 * - any client field that names authority (CLIENT_AUTHORITY_FIELDS: trusted,
 *   tenant_id, organization_id, roles, telemetry_consent, available, ...) is
 *   dropped here as well; the global ValidationPipe (forbidNonWhitelisted)
 *   already refuses such fields at the HTTP boundary, this is defence in depth
 *   for in-process callers;
 * - claims are recorded through ClientClaimsService under the tenant from the
 *   verified JWT and the organization of the target profile read with a
 *   tenant predicate, never a client-supplied scope.
 *
 * No route records claims on its own (the spec names none): recording rides
 * only on the existing device routes. OPEN QUESTION FR-019-ROUTE.
 */
import { createHash } from 'node:crypto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import {
  CLIENT_AUTHORITY_FIELDS,
  type ClientClaimKind,
} from '../common/graph-security-keys-supply-chain-policy-helper';
import type {
  ClientClaimInput,
  ClientClaimScope,
} from './client-claims.service';
import {
  AddTrustedDeviceDto,
  CheckTrustedDeviceDto,
} from './dto/security-extras.dto';

/** Device-route body field -> closed claim kind (TLS_FAILURE never rides here). */
export const DEVICE_CLAIM_FIELDS: Readonly<Record<string, ClientClaimKind>> =
  Object.freeze({
    device_integrity: 'DEVICE_INTEGRITY',
    root_jailbreak: 'ROOT_JAILBREAK',
    biometric_presence: 'BIOMETRIC_PRESENCE',
    distribution_channel: 'DISTRIBUTION_CHANNEL',
    app_signature: 'APP_SIGNATURE',
  });

/** The only fields a registration may persist to trusted_devices. */
export const REGISTER_DEVICE_FIELDS = Object.freeze([
  'device_fingerprint',
  'device_name',
  'device_type',
  'browser',
  'os',
  'ip_address',
] as const);

const CLAIM_VALUE_MAX = 64;
const CLAIM_DESCRIPTION =
  'Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability';

/** POST /security/devices/:userId/trusted body: registration plus optional telemetry claims. */
export class SecurityKeysTrustedDeviceRegisterDto extends AddTrustedDeviceDto {
  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  device_integrity?: string;

  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  root_jailbreak?: string;

  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  biometric_presence?: string;

  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  distribution_channel?: string;

  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  app_signature?: string;
}

/** POST /security/devices/:userId/check body: fingerprint plus optional telemetry claims. */
export class SecurityKeysTrustedDeviceCheckDto extends CheckTrustedDeviceDto {
  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  device_integrity?: string;

  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  root_jailbreak?: string;

  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  biometric_presence?: string;

  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  distribution_channel?: string;

  @ApiPropertyOptional({
    description: CLAIM_DESCRIPTION,
    maxLength: CLAIM_VALUE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CLAIM_VALUE_MAX)
  app_signature?: string;
}

/** 200 body of the check route: server-decided from trusted_devices only. */
export class SecurityKeysTrustedDeviceCheckResultDto {
  @ApiProperty({
    description:
      'True only when a trusted_devices row exists; never from a client claim',
  })
  isTrusted!: boolean;
}

/** 201 body of the registration route (the persisted trusted_devices row). */
export class SecurityKeysTrustedDeviceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) user_id!: string;
  @ApiProperty() device_fingerprint!: string;
  @ApiProperty({ type: String, nullable: true }) device_name!: string | null;
  @ApiProperty({ type: String, nullable: true }) device_type!: string | null;
  @ApiProperty({ type: String, nullable: true }) browser!: string | null;
  @ApiProperty({ type: String, nullable: true }) os!: string | null;
  @ApiProperty({ type: String, nullable: true }) ip_address!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  last_used_at!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: Date | null;
}

/** Claims split off a device body; `value` is a bounded string. */
export type DeviceClaim = Omit<ClientClaimInput, 'device_ref'>;

function claimValue(raw: unknown): string | null {
  if (typeof raw === 'string')
    return raw.trim() ? raw.trim().slice(0, CLAIM_VALUE_MAX) : null;
  if (
    typeof raw === 'boolean' ||
    (typeof raw === 'number' && Number.isFinite(raw))
  )
    return String(raw);
  return null;
}

/**
 * Split a device body into the fields a route may use and the telemetry
 * claims. Claim fields and every authority field are absent from `fields`.
 */
export function splitDeviceClaims<K extends string>(
  body: unknown,
  allowed: readonly K[],
): { fields: Partial<Record<K, string>>; claims: DeviceClaim[] } {
  const src = (body && typeof body === 'object' ? body : {}) as Record<
    string,
    unknown
  >;
  const fields: Partial<Record<K, string>> = {};
  for (const key of allowed) {
    if (CLIENT_AUTHORITY_FIELDS.includes(key) || key in DEVICE_CLAIM_FIELDS)
      continue;
    const v = src[key];
    if (typeof v === 'string') fields[key] = v;
  }
  const claims: DeviceClaim[] = [];
  for (const [field, kind] of Object.entries(DEVICE_CLAIM_FIELDS)) {
    const value = claimValue(src[field]);
    if (value !== null) claims.push({ claim_kind: kind, value });
  }
  return { fields, claims };
}

/** Opaque device reference: a hash of the fingerprint, never the raw value. */
export function deviceRef(fingerprint: string): string {
  return createHash('sha256')
    .update(`trusted-device:${fingerprint}`)
    .digest('hex');
}

/**
 * Server-derived claim scope: tenant from the verified JWT, organization from
 * the target profile under a tenant predicate. Null when either is unknown, in
 * which case no claim is recorded (never a NULL-scoped telemetry row).
 */
export async function resolveClaimScope(
  prisma: Pick<PrismaService, 'profiles'>,
  tenantId: string | null | undefined,
  userId: string,
): Promise<ClientClaimScope | null> {
  if (!tenantId || !userId) return null;
  const profile = await prisma.profiles.findFirst({
    where: { id: userId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  const organizationId = profile?.organization_id ?? null;
  return organizationId ? { tenantId, organizationId } : null;
}
