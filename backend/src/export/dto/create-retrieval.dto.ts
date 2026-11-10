import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreateRetrievalDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The confirmed recipient this retrieval is bound to',
  })
  @IsUUID()
  recipient_id!: string;
}
