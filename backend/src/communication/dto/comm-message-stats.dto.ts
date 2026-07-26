import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

/**
 * Response shape for GET /communication/messages/stats.
 *
 * Backs the four KPI cards on the portal messaging dashboard
 * (apps/portal/src/components/communication/MessageStats.tsx). Before this
 * endpoint existed the portal's GET .../messages/stats fell through to the
 * `messages/:id` param route and 400'd on the UUID pipe, and because every card
 * reads `stats?.x || 0` all four silently rendered 0 for every tenant — the
 * dashboard reported zero messaging activity with no error and no empty state.
 *
 * All counts are per-caller AND per-tenant: they describe the authenticated
 * user's own mailbox inside their own tenant, never tenant-wide totals.
 */
export class CommMessageStatsResponseDto {
  @ApiProperty({
    description: 'Messages the caller sent (messages.sender_id = caller)',
    example: 12,
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  sent!: number;

  @ApiProperty({
    description:
      'Messages addressed to the caller and not deleted-for-them ' +
      '(message_recipients rows with deleted_at IS NULL)',
    example: 34,
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  received!: number;

  @ApiProperty({
    description:
      'Subset of `received` the caller has not opened (read_at IS NULL)',
    example: 5,
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  unread!: number;

  @ApiProperty({
    description: 'sent + received',
    example: 46,
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  total!: number;
}
