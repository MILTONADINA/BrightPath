import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ICT_TICKET_BOUNDS,
  ICT_TICKET_CATEGORIES,
  ICT_TICKET_PRIORITIES,
  type IctTicketCategory,
  type IctTicketPriority,
} from './ict-ticket-vocabulary';

/**
 * POST /it-support/tickets (FR-002, FR-010, FR-015). Requester and leaf school
 * are server-derived; the body carries no scope, requester or status field and
 * the global ValidationPipe (whitelist + forbidNonWhitelisted) rejects any.
 */
export class IctSupportCreateTicketDto {
  @ApiProperty({
    description:
      'Client-generated intent id (UUID). Retries reuse it; the server returns the first outcome.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Short title. Do not paste passwords or codes.',
    minLength: 1,
    maxLength: ICT_TICKET_BOUNDS.TITLE_MAX,
  })
  @IsString()
  @Length(1, ICT_TICKET_BOUNDS.TITLE_MAX)
  title!: string;

  @ApiPropertyOptional({
    description:
      'Minimum-necessary description. Secret-shaped content is redacted before it is stored.',
    maxLength: ICT_TICKET_BOUNDS.DESCRIPTION_MAX,
  })
  @IsOptional()
  @IsString()
  @MaxLength(ICT_TICKET_BOUNDS.DESCRIPTION_MAX)
  description?: string;

  @ApiProperty({ enum: ICT_TICKET_CATEGORIES, enumName: 'IctTicketCategory' })
  @IsIn(ICT_TICKET_CATEGORIES)
  category!: IctTicketCategory;

  @ApiProperty({ enum: ICT_TICKET_PRIORITIES, enumName: 'IctTicketPriority' })
  @IsIn(ICT_TICKET_PRIORITIES)
  priority!: IctTicketPriority;
}
