import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { NATIVE_CAPABILITY_PATTERN } from '../native-capability-helper';

/** Empty bind input; unknown fields are forbidden by the route validation pipe. */
export class NativeBindDto {
  @ApiProperty({ enum: [1], required: false, default: 1 })
  @IsOptional()
  @Equals(1)
  protocolVersion?: number;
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
export class NativeBindResponseDto {
  @ApiProperty({ format: 'uuid' })
  sessionId!: string;
  @ApiProperty({
    description:
      'Store only in the native secure adapter until acknowledgement.',
  })
  revocationCapability!: string;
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
