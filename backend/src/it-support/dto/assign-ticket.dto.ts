import { IsInt, IsUUID, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * POST /it-support/tickets/:ticketId/assignment (FR-002, FR-003). The assignee
 * must hold an ICT grant for the ticket's leaf school; the server checks it.
 */
export class IctSupportAssignTicketDto {
  @ApiProperty({ format: 'uuid', description: 'Client intent id for this assignment' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Technician to assign (user id)' })
  @IsUUID()
  assignee_id!: string;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    description: 'Ticket version the caller last read (compare-and-set)',
  })
  @IsInt()
  @Min(1)
  version!: number;
}
