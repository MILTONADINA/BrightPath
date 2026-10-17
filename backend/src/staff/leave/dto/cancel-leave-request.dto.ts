import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

/** Cancel body. The intent makes a lost-response retry return the committed result. */
export class CancelLeaveRequestDto {
  @ApiProperty({
    description:
      'Client intent id: a retry of the same intent returns the committed cancellation',
    format: 'uuid',
  })
  @IsUUID()
  @IsNotEmpty()
  intent_id!: string;
}
