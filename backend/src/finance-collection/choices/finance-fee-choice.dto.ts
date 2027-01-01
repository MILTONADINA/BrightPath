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
} from 'class-validator';
import {
  LIST_CURSOR_ID_DTO_PATTERN,
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../common/bound-list-cursor.helper';
import { LiveKeysetModeDto } from '../../common/dto/keyset-list-mode.dto';

export class FinanceFeeChoicePageQueryDto {
  @ApiPropertyOptional({
    description: LIST_CURSOR_QUERY_DESCRIPTION,
    maxLength: LIST_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** The school the form is for; it must be one the caller's grant names. */
export class FinanceFeeChoiceSchoolQueryDto extends FinanceFeeChoicePageQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class FinanceFeeChoiceYearQueryDto extends FinanceFeeChoiceSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;
}

export class FinanceFeeChoiceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class FinanceFeeChoicePageDto extends LiveKeysetModeDto {
  @ApiProperty({ type: [FinanceFeeChoiceDto] })
  data!: FinanceFeeChoiceDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;

  @ApiProperty()
  complete!: boolean;
}
