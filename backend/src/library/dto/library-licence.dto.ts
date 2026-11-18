import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * US-23.3 / BP-LIBRARY-LICENCE-REGISTER-001 (FR-002). A licence carries its exact
 * entitlement reference, a concurrency limit above zero and an expiry instant.
 * There is no title, copy or counter field: a catalogue title or a physical
 * copy cannot express digital use rights (whitelist + forbidNonWhitelisted).
 */
export class RegisterLibraryLicenceDto {
  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
  @ApiPropertyOptional({
    description: 'Licensing school (organization) ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({
    description: 'Exact entitlement reference from the licence agreement',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @Matches(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/)
  entitlement_ref!: string;

  @ApiProperty({
    description: 'Concurrent seats (must be above zero)',
    minimum: 1,
    maximum: 10000,
  })
  @IsInt()
  @Min(1)
  @Max(10000)
  concurrency_limit!: number;

  @ApiProperty({
    description: 'Expiry instant (ISO 8601)',
    example: '2027-01-31T23:59:59Z',
  })
  @IsDateString()
  expires_at!: string;
}

/** A change names the version the caller read; the entitlement reference is fixed. */
export class ChangeLibraryLicenceDto {
  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
  @ApiProperty({
    description: 'Licence version the caller last read',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(1000000)
  expected_version!: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 10000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  concurrency_limit?: number;

  @ApiPropertyOptional({ description: 'New expiry instant (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  expires_at?: string;
}

export class GrantLicenceSeatDto {
  @ApiProperty({ description: 'User holding the seat', format: 'uuid' })
  @IsUUID()
  holder_id!: string;

  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** FR-003: a seat release names its intent, so a replayed release is one release. */
export class ReleaseLicenceSeatDto {
  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** One concurrent licence seat row, as the seat routes return it (FR-016). */
export class LibraryLicenceSeatDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) licence_id!: string;
  @ApiProperty({ format: 'uuid' }) holder_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) granted_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  released_at!: string | null;
}
