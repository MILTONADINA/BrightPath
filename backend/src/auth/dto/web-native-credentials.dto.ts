import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/**
 * Feature 42 FR-011 / FR-015 / FR-018 browser DTOs. Allowlisted only: no
 * database row, provider payload, IP address, raw user agent, handle, digest
 * or raw row id ever crosses this boundary. Validation runs with
 * whitelist + forbidNonWhitelisted (controller pipe), so unknown fields 400.
 */

const REF_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const CURSOR_PATTERN = /^v1\.[A-Za-z0-9_-]{43}$/;

export class WebNativeCredentialsListQueryDto {
  @ApiPropertyOptional({
    description:
      'Opaque keyset cursor returned as next_cursor by the previous page.',
    pattern: CURSOR_PATTERN.source,
  })
  @IsOptional()
  @IsString()
  @Matches(CURSOR_PATTERN)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Security-actor listing of ANOTHER principal. Requires an explicit scope grant (none exists: deny-by-default), a reason and an audit row.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  target_user_id?: string;

  @ApiPropertyOptional({
    description: 'Required reason when target_user_id is given.',
    minLength: 1,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason?: string;
}

export class WebNativeCredentialsRefParamDto {
  @ApiProperty({
    description: 'Opaque revoke reference from the session list.',
    pattern: REF_PATTERN.source,
  })
  @IsString()
  @Matches(REF_PATTERN)
  ref!: string;
}

export class WebNativeCredentialsRevokeDto {
  @ApiProperty({
    description:
      'Client intent id. Sent together with the Idempotency-Key header; a replay after success returns the first outcome.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

export enum WebNativeCredentialsSurface {
  PORTAL = 'PORTAL',
  DEVICE = 'DEVICE',
}

export enum WebNativeCredentialsDeviceClass {
  DESKTOP = 'DESKTOP',
  MOBILE = 'MOBILE',
  TABLET = 'TABLET',
  UNKNOWN = 'UNKNOWN',
}

export class WebNativeCredentialsSessionFactDto {
  @ApiProperty({
    description: 'Opaque revoke reference (useless to any other principal).',
    pattern: REF_PATTERN.source,
  })
  ref!: string;

  @ApiProperty({
    enum: WebNativeCredentialsSurface,
    enumName: 'WebNativeCredentialsSurface',
  })
  surface!: WebNativeCredentialsSurface;

  @ApiProperty({
    enum: WebNativeCredentialsDeviceClass,
    enumName: 'WebNativeCredentialsDeviceClass',
  })
  deviceClass!: WebNativeCredentialsDeviceClass;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'UTC hour the session started (minutes zeroed).',
  })
  startedHour!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'UTC hour of last observed activity (minutes zeroed).',
  })
  lastActiveHour!: string | null;

  @ApiProperty({ description: 'True for the session making this request.' })
  current!: boolean;
}

export class WebNativeCredentialsSessionPageDto {
  @ApiProperty({ type: [WebNativeCredentialsSessionFactDto], maxItems: 100 })
  items!: WebNativeCredentialsSessionFactDto[];

  @ApiProperty({ type: String, nullable: true, pattern: CURSOR_PATTERN.source })
  next_cursor!: string | null;
}

export enum WebNativeCredentialsRevokeStatus {
  REVOKED = 'REVOKED',
}

export class WebNativeCredentialsRevokeOutcomeDto {
  @ApiProperty({
    enum: WebNativeCredentialsRevokeStatus,
    enumName: 'WebNativeCredentialsRevokeStatus',
  })
  status!: WebNativeCredentialsRevokeStatus;

  @ApiProperty({
    description:
      'True when the requesting session was revoked (its cookie is cleared).',
  })
  current_included!: boolean;
}

/** Idempotency-Key header bounds (the shared interceptor reads the value). */
export const WEB_NATIVE_IDEMPOTENCY_KEY_MIN = 8;
export const WEB_NATIVE_IDEMPOTENCY_KEY_MAX = 255;
