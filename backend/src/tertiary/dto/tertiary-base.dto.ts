import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** School leaf every tertiary request names explicitly (ADR-006). */
export class TertiarySchoolDto {
  @ApiProperty({ format: 'uuid', description: 'School (organization) leaf' })
  @IsUUID()
  organization_id!: string;
}

/** A school-scoped mutation: leaf plus the client intent that makes it replayable. */
export class TertiaryIntentDto extends TertiarySchoolDto {
  @ApiProperty({
    maxLength: 128,
    description: 'Client intent id for idempotent replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;
}

/** Keyset-style bounded page (limit <= 100). */
export class TertiaryPageQueryDto extends TertiarySchoolDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Return rows after this id',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}
