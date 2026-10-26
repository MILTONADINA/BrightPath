import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsInt,
  IsUUID,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { strictQueryInt } from '../../common/dto/pagination.dto';

export abstract class LibraryCursorQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque continuation cursor',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 25,
  })
  @IsOptional()
  @Transform(({ value }) => strictQueryInt(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ListLibraryTitlesQueryDto extends LibraryCursorQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;
}

export class ListLibraryReservationsQueryDto extends LibraryCursorQueryDto {
  @ApiPropertyOptional({
    description: 'Only the holds of this learner',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;
}
