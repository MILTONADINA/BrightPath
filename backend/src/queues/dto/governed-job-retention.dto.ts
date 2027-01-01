import { GovernedRecordIntentDto } from './governed-record.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

/** The column's range, not a policy: the database requires at least one day. */
const INT4_MAX = 2_147_483_647;

/** Feature 55 GR-06: the periods are data from the recorded decision. */
export class DraftJobRetentionDto extends GovernedRecordIntentDto {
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

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  reason!: string;
}
