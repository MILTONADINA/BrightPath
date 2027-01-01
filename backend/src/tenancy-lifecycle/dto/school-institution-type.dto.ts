import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  INSTITUTION_TYPES,
  type InstitutionType,
} from '../../organization/organization-institutions-taxonomy.constants';

export class SchoolInstitutionTypeQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Cursor: the last school of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

/** SV-8: the owner's pick. There is no version to base on: it is the first. */
export class SchoolInstitutionTypePickDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: INSTITUTION_TYPES })
  @IsIn(INSTITUTION_TYPES)
  institution_type!: InstitutionType;

  @ApiProperty({ maxLength: 500 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class SchoolInstitutionTypeItemDto {
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, enum: INSTITUTION_TYPES, nullable: true })
  institution_type!: string | null;
  @ApiProperty({
    type: String,
    enum: INSTITUTION_TYPES,
    nullable: true,
    description: 'Saved for an unclassified school and not yet published',
  })
  draft_institution_type!: string | null;
}

export class SchoolInstitutionTypeMetaDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
  @ApiProperty() complete!: boolean;
}

export class SchoolInstitutionTypeChoiceDto {
  @ApiProperty({ enum: INSTITUTION_TYPES }) code!: InstitutionType;
  @ApiProperty() name!: string;
}

export class SchoolInstitutionTypePageDto {
  @ApiProperty({ type: [SchoolInstitutionTypeChoiceDto] })
  institution_types!: SchoolInstitutionTypeChoiceDto[];
  @ApiProperty({ type: [SchoolInstitutionTypeItemDto] })
  data!: SchoolInstitutionTypeItemDto[];
  @ApiProperty({ type: SchoolInstitutionTypeMetaDto })
  meta!: SchoolInstitutionTypeMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class SchoolInstitutionTypeViewDto {
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: INSTITUTION_TYPES }) institution_type!: string;
  @ApiProperty() draft_no!: number;
}
