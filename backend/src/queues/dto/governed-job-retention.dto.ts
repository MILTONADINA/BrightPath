import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsISO8601,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** The column's range, not a policy: the database requires at least one day. */
const INT4_MAX = 2_147_483_647;

/** Feature 55 GR-06: the periods are data from the recorded decision. */
export class DraftJobRetentionDto {
  @ApiProperty()
  @Matches(/^[a-z][a-z0-9_.:-]{0,31}$/)
  queue!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  completedRetentionDays!: number;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  terminalRetentionDays!: number;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effectiveAt!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}
