import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { FileCategory } from './upload-url.dto';
import { FILE_LIFECYCLE_STATES } from '../file-lifecycle.types';

/** Exact ADR-006 school leaf every lifecycle step is scoped to. */
export class FileIssuanceSchoolScopeDto {
  @ApiProperty({ format: 'uuid', description: 'Operational school leaf' })
  @IsUUID()
  organization_id!: string;
}

export class FileIssuanceReserveDto extends FileIssuanceSchoolScopeDto {
  @ApiProperty({ enum: FileCategory })
  @IsEnum(FileCategory)
  category!: FileCategory;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MaxLength(255)
  @Matches(/^[^/\\\0]+$/)
  file_name!: string;

  @ApiProperty({ example: 'application/pdf', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  mime_type!: string;

  @ApiProperty({ minimum: 1, description: 'Exact expected byte count' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  size_bytes!: number;

  @ApiProperty({
    format: 'uuid',
    description:
      'Stable client intent (FR-016 durable contract kept from the removed feature 15 reserve route)',
  })
  @IsUUID()
  intent_id!: string;
}

/** Confirm body: the school leaf plus the FR-016 durable intent. */
export class FileIssuanceConfirmDto extends FileIssuanceSchoolScopeDto {
  @ApiProperty({ format: 'uuid', description: 'Stable client intent (FR-016)' })
  @IsUUID()
  intent_id!: string;
}

export class FileIssuanceAttachDto extends FileIssuanceSchoolScopeDto {
  @ApiProperty({ maxLength: 64, pattern: '^[a-z][a-z0-9_]{0,63}$' })
  @Matches(/^[a-z][a-z0-9_]{0,63}$/)
  entity_type!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  entity_id!: string;
}

export class FileIssuanceReservationResponseDto {
  @ApiProperty({ format: 'uuid' }) reservationId!: string;
  @ApiProperty({
    description: 'One-purpose transfer capability; never persist it',
  })
  uploadUrl!: string;
  @ApiProperty({ format: 'date-time' }) expiresAt!: string;
}

export class FileIssuanceLifecycleResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: FILE_LIFECYCLE_STATES }) state!: string;
  @ApiProperty({ format: 'date-time' }) stateChangedAt!: string;
  @ApiProperty({ minimum: 0 }) ageSeconds!: number;
  @ApiProperty({ format: 'uuid', nullable: true, type: String }) conflictId!:
    string | null;
  @ApiProperty() attached!: boolean;
}
