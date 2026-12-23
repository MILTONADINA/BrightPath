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
import { LocalePolicyIntentDto } from './locale-policy-common.dto';

/** Keyset page request of a lifecycle list (LC-006): 1..100 rows, id cursor. */
export class LocalePolicyRecordPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Cursor: the last id of the previous page',
  })
  @IsOptional()
  @IsUUID('4')
  after?: string;
}

/** Approval of a control-plane draft: the approver records the decision relied on. */
export class LocalePolicyApproveDraftDto extends LocalePolicyIntentDto {
  @ApiProperty({
    maxLength: 200,
    description: 'Reference of the decision that admits this record',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  decision_ref!: string;
}
