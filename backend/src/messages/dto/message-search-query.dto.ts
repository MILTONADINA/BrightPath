import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Query DTO for GET /messages/search. The portal (useSearchMessages) only ever
 * sends a `query` string; an empty/whitespace term yields an honest empty list.
 */
export class MessageSearchQueryDto {
  @ApiPropertyOptional({
    description: 'Free-text term matched against message subject and body',
    example: 'field trip',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  query?: string;
}
