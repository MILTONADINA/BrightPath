import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ICT_EVIDENCE_REF_PATTERN,
  ICT_TICKET_BOUNDS,
  ICT_TICKET_STATUSES,
  type IctTicketStatus,
} from './ict-ticket-vocabulary';

/**
 * Re-exported for callers of the previous module path. The vocabulary is
 * defined once in ict-ticket-vocabulary.ts.
 */
export { ICT_TICKET_STATUSES as TICKET_STATUSES } from './ict-ticket-vocabulary';
export type { IctTicketStatus as TicketStatus } from './ict-ticket-vocabulary';

/**
 * PATCH /it-support/tickets/:ticketId (FR-002, FR-003, FR-015). Compare-and-set
 * on `version`; `on_hold` and any other value outside the closed vocabulary is
 * rejected by validation.
 */
export class IctSupportUpdateTicketStatusDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id for this change',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ICT_TICKET_STATUSES, enumName: 'IctTicketStatus' })
  @IsIn(ICT_TICKET_STATUSES)
  status!: IctTicketStatus;

  @ApiProperty({
    maximum: 2147483647,
    type: 'integer',
    minimum: 1,
    description: 'Ticket version the caller last read (compare-and-set)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiPropertyOptional({
    maxLength: ICT_TICKET_BOUNDS.RESOLUTION_NOTE_MAX,
    description: 'Resolution note; screened and redacted like the description',
  })
  @IsOptional()
  @IsString()
  @MaxLength(ICT_TICKET_BOUNDS.RESOLUTION_NOTE_MAX)
  resolution_note?: string;

  @ApiPropertyOptional({
    maxLength: ICT_TICKET_BOUNDS.EVIDENCE_REF_MAX,
    pattern: ICT_EVIDENCE_REF_PATTERN.source,
    description:
      'Opaque evidence reference. Without it closure records "resolved locally, no provider effect evidenced".',
  })
  @IsOptional()
  @IsString()
  @MaxLength(ICT_TICKET_BOUNDS.EVIDENCE_REF_MAX)
  @Matches(ICT_EVIDENCE_REF_PATTERN)
  evidence_ref?: string;
}
