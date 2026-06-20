import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, Max, Min } from 'class-validator';

/**
 * Body for PUT /organization/dunning-settings and shape returned by
 * GET /organization/dunning-settings.
 *
 * Persists the caller tenant's automatic payment-reminder (dunning) schedule
 * and notification channels. The tenant is derived from the JWT — never the
 * body. Backed by the generic `tenant_settings` table under
 * setting_category = 'dunning'. The subscription-lifecycle cron reads these
 * values per tenant instead of hardcoded defaults.
 *
 * The day fields are ordinal thresholds (days past the due date). They must be
 * strictly increasing so the cron escalates correctly:
 * firstReminder < secondReminder < finalNotice < autoSuspend. That ordering is
 * enforced in the service (it can depend on multiple fields), not here.
 */
export class DunningSettingsDto {
  @ApiProperty({ description: 'Whether dunning automation is enabled' })
  @IsBoolean()
  enabled!: boolean;

  @ApiProperty({
    description: 'Days after due date to send the first reminder',
    minimum: 1,
    maximum: 365,
  })
  @IsInt()
  @Min(1)
  @Max(365)
  firstReminderDays!: number;

  @ApiProperty({
    description: 'Days after due date to send the second reminder',
    minimum: 1,
    maximum: 365,
  })
  @IsInt()
  @Min(1)
  @Max(365)
  secondReminderDays!: number;

  @ApiProperty({
    description: 'Days after due date to send the final notice',
    minimum: 1,
    maximum: 365,
  })
  @IsInt()
  @Min(1)
  @Max(365)
  finalNoticeDays!: number;

  @ApiProperty({
    description: 'Days after due date to auto-suspend the subscription',
    minimum: 1,
    maximum: 365,
  })
  @IsInt()
  @Min(1)
  @Max(365)
  autoSuspendDays!: number;

  @ApiProperty({ description: 'Send dunning notifications by email' })
  @IsBoolean()
  emailEnabled!: boolean;

  @ApiProperty({ description: 'Send dunning notifications by SMS' })
  @IsBoolean()
  smsEnabled!: boolean;

  @ApiProperty({ description: 'Send dunning notifications in-app' })
  @IsBoolean()
  inAppEnabled!: boolean;
}
