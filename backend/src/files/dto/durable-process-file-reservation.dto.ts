import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  FILE_MAX_EXPECTED_BYTES,
  FILE_PURPOSES,
} from '../lifecycle/file-lifecycle-policy';

/**
 * FR-011 reserve body. The global ValidationPipe runs with
 * `forbidNonWhitelisted`, so any caller-chosen `path`, `bucket`, `url` or
 * capability property is refused with 400 before the handler runs; the
 * service re-checks every value (BP-BLUEPRINT-0062-R01-AC-001).
 */
export class DurableProcessReserveFileDto {
  @ApiProperty({
    description: 'Declared purpose; binds size and type policy',
    enum: [...FILE_PURPOSES],
    example: 'document',
  })
  @IsString()
  @IsIn(FILE_PURPOSES as string[])
  purpose!: string;

  @ApiProperty({
    description: 'School (organization) the object is reserved in',
    format: 'uuid',
  })
  @IsUUID()
  scope_ref!: string;

  @ApiProperty({
    description: 'Exact byte length the client will transfer',
    minimum: 1,
    maximum: FILE_MAX_EXPECTED_BYTES,
    example: 204800,
  })
  @IsInt()
  @Min(1)
  @Max(FILE_MAX_EXPECTED_BYTES)
  expected_bytes!: number;

  @ApiProperty({
    description: 'Declared content type',
    example: 'application/pdf',
  })
  @IsString()
  @MaxLength(127)
  @Matches(/^[a-z]+\/[a-z0-9\-+.]+$/, {
    message: 'Invalid content type format',
  })
  content_type!: string;

  @ApiProperty({
    description: 'Lower-case hex SHA-256 of the exact bytes',
    pattern: '^[a-f0-9]{64}$',
  })
  @Matches(/^[a-f0-9]{64}$/, {
    message: 'checksum must be a SHA-256 hex digest',
  })
  checksum!: string;

  @ApiProperty({
    description: 'Client intent id; a replay returns the same reservation',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** FR-007 reacquisition body. */
export class DurableProcessReacquireFileDto {
  @ApiProperty({
    description: 'Byte offset the client has durably acknowledged',
    minimum: 0,
    maximum: FILE_MAX_EXPECTED_BYTES,
  })
  @IsInt()
  @Min(0)
  @Max(FILE_MAX_EXPECTED_BYTES)
  offset!: number;

  @ApiProperty({
    description:
      'Client intent id of this reacquisition (FR-016). Replay safety is the offset CAS; the capability is never cached.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

export class DurableProcessFileCapabilityDto {
  @ApiProperty({
    description:
      'One-purpose transfer URL. A credential: hold it in request-lifetime memory only; never persist, log or share it.',
  })
  url!: string;

  @ApiProperty({ description: 'Capability expiry', format: 'date-time' })
  expires_at!: string;
}

export class DurableProcessFileReservationResponseDto {
  @ApiProperty({
    description:
      'Opaque, non-authorizing reservation reference (may be persisted)',
  })
  reservation_ref!: string;

  @ApiProperty({ type: DurableProcessFileCapabilityDto })
  capability!: DurableProcessFileCapabilityDto;

  @ApiProperty({ description: 'Server-acknowledged byte offset', minimum: 0 })
  offset!: number;

  @ApiProperty({ description: 'Reservation expiry', format: 'date-time' })
  expires_at!: string;
}
