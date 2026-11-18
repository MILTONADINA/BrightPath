import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  EXIT_CUSTODY_ITEM_KINDS,
  type ExitCustodyItemKind,
} from '../employment-exit-custody.rules';

/** Open one exit custody work item for an effective exit (feature-16 US-16.6). */
export class CreateExitCustodyItemDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay returns the same item',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    enum: EXIT_CUSTODY_ITEM_KINDS,
    description:
      'One work item kind. Disputed debt and missing asset are records and never hold wages.',
  })
  @IsIn(EXIT_CUSTODY_ITEM_KINDS)
  item_kind!: ExitCustodyItemKind;

  @ApiPropertyOptional({
    description:
      'Opaque reference to the custody record. Evidence text is never accepted.',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  evidence_ref?: string;
}

/** List query for one exit's custody items; at most 100 per page (FR-008, API rules). */
export class ListExitCustodyItemsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  offset?: number;
}
