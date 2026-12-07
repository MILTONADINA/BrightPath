import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmpty,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

/** Additive wire contract; legacy addresses remain documented, never authorized. */
export class StorageReadDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Confirmed upload reservation identifier.',
  })
  @ValidateIf(
    (dto: StorageReadDto) =>
      dto.reservationId !== undefined || !dto.sharedResourceId,
  )
  @IsUUID('4')
  reservationId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Shared resource identifier; mutually exclusive with reservationId.',
  })
  @IsOptional()
  @IsUUID('4')
  sharedResourceId?: string;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: 49,
    default: 0,
    description: 'Index into the server-stored shared resource file list.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(49) // Shared resource file_paths is bounded to 50 entries.
  fileIndex?: number;

  @ApiPropertyOptional({ enum: ['download', 'view'], default: 'download' })
  @IsOptional()
  @IsIn(['download', 'view'])
  purpose?: 'download' | 'view';

  @ApiPropertyOptional({
    type: String,
    deprecated: true,
    description: 'Deprecated; caller-chosen addresses are refused.',
  })
  @IsEmpty({ message: 'Invalid storage reference' })
  bucket?: string;

  @ApiPropertyOptional({
    type: String,
    deprecated: true,
    description: 'Deprecated; caller-chosen addresses are refused.',
  })
  @IsEmpty({ message: 'Invalid storage reference' })
  path?: string;
}
