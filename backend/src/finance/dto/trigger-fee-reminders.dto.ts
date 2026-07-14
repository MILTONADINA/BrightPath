import { IsOptional, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** Body for POST /finance/fee-reminders/trigger. */
export class TriggerFeeRemindersDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Restrict dispatch to a single rule; omit to run all active rules',
  })
  @IsOptional()
  @IsUUID()
  ruleId?: string;
}
