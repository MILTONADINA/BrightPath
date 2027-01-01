import { GovernedRecordIntentDto } from './governed-record.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

/** The column's range, not a policy: the database requires a positive number. */
const INT4_MAX = 2_147_483_647;

/** Feature 55 GR-06: the periods are data from the named decision. */
export class DraftWebhookRetentionDto extends GovernedRecordIntentDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  outboxRetentionDays!: number;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(INT4_MAX)
  historyRetentionDays!: number;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  decisionRef!: string;
}
