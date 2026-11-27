import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { NATIVE_CAPABILITY_PATTERN } from '../native-capability-helper';
import { NATIVE_SESSION_GENERATION_PATTERN } from '../native-capture-lease.helper';

/** Bind input; unknown fields are forbidden by the route validation pipe. */
export class NativeBindDto {
  // No `default` here: openapi-generator renders a numeric enum default as
  // valueOf(1), which does not compile in the generated Dart model.
  @ApiProperty({ enum: [1], required: false })
  @IsOptional()
  @Equals(1)
  protocolVersion?: number;

  @ApiProperty({
    required: false,
    pattern: NATIVE_SESSION_GENERATION_PATTERN.source,
    description:
      'Device session generation id (ADR-012 F12). Scopes the capture lease; not a credential and grants nothing. Absent: the lease is unavailable.',
  })
  @IsOptional()
  @IsString()
  @Matches(NATIVE_SESSION_GENERATION_PATTERN)
  generation?: string;
}
export class NativeLogoutDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Backend session id returned by native bind.',
  })
  @IsUUID()
  sessionId!: string;
}
export class NativeRevocationDto extends NativeLogoutDto {
  @ApiProperty({
    pattern: NATIVE_CAPABILITY_PATTERN.source,
    description:
      'Single-purpose native revocation capability; never send with Authorization or Cookie.',
  })
  @IsString()
  @Matches(NATIVE_CAPABILITY_PATTERN)
  capability!: string;
}
/** ADR-012 section 6 offline capture lease. Grants no server authority. */
export class NativeCaptureLeaseDto {
  @ApiProperty({ format: 'uuid' })
  leaseId!: string;
  @ApiProperty({
    enum: ['active', 'unavailable'],
    description:
      'unavailable: no approved lease length, scope or generation; the device refuses capture.',
  })
  state!: 'active' | 'unavailable';
  @ApiProperty({ format: 'uuid' })
  principalId!: string;
  @ApiProperty({ format: 'uuid', type: String, nullable: true })
  tenantId!: string | null;
  @ApiProperty({ format: 'uuid', type: String, nullable: true })
  schoolId!: string | null;
  @ApiProperty({ type: String, nullable: true })
  generation!: string | null;
  @ApiProperty({ format: 'date-time', description: 'Server issue time.' })
  issuedAt!: string;
  @ApiProperty({
    format: 'date-time',
    type: String,
    nullable: true,
    description: 'Server expiry; the device clock never extends it.',
  })
  expiresAt!: string | null;
}
export class NativeBindResponseDto {
  @ApiProperty({ format: 'uuid' })
  sessionId!: string;
  @ApiProperty({
    description:
      'Store only in the native secure adapter until acknowledgement.',
  })
  revocationCapability!: string;
  @ApiProperty({ type: NativeCaptureLeaseDto })
  captureLease!: NativeCaptureLeaseDto;
}
export class NativeRevocationResponseDto {
  @ApiProperty({
    enum: ['REVOKED'],
    description:
      'Backend cutoff acknowledged, NOT necessarily provider revocation.',
  })
  status!: 'REVOKED';
  @ApiProperty({
    enum: ['PENDING', 'REVOKED'],
    description:
      'PENDING must retain honest provider-revocation pending state.',
  })
  providerRevocation!: 'PENDING' | 'REVOKED';
}
