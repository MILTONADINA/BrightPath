import { IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateTicketStatusDto {
  @ApiProperty({
    description:
      'New status for the ticket (e.g. open, in_progress, resolved, closed)',
  })
  @IsString()
  @MaxLength(100)
  status!: string;
}
