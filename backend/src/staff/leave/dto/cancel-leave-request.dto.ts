import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/** Cancel body. The intent makes a lost-response retry return the committed result. */
export class CancelLeaveRequestDto {
  @ApiPropertyOptional({
    description:
      'Client intent id: a retry of the same intent returns the committed cancellation',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  intent_id?: string;
}
