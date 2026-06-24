import { IsIn, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// Single source of truth for the IT ticket status vocabulary. Reused by the DTO
// (input validation) and the service aggregation buckets in getStats so an
// out-of-vocabulary status can never persist and silently escape the
// open/in_progress/resolved/critical counts.
export const TICKET_STATUSES = [
  'open',
  'in_progress',
  'resolved',
  'closed',
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];

export class UpdateTicketStatusDto {
  @ApiProperty({
    description: 'New status for the ticket',
    enum: TICKET_STATUSES,
  })
  @IsString()
  @MaxLength(100)
  @IsIn(TICKET_STATUSES)
  status!: TicketStatus;
}
