import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class SubjectCatalogueSchoolDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006).' })
  @IsUUID()
  organization_id!: string;
}

export class DraftSubjectCatalogueDto extends SubjectCatalogueSchoolDto {
  @ApiProperty({ maxLength: 50 })
  @IsString()
  @Length(1, 50)
  @Matches(/\S/)
  subject_code!: string;

  @ApiProperty()
  @IsBoolean()
  is_core!: boolean;

  @ApiProperty({
    minimum: 0,
    description: 'Published version this draft replaces (0 when none).',
  })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  base_version!: number;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/)
  reason!: string;
}

export class ListSubjectCatalogueDto extends SubjectCatalogueSchoolDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'nextCursor from the previous page.' })
  @IsOptional()
  @IsString()
  @Length(1, 2048)
  cursor?: string;
}
