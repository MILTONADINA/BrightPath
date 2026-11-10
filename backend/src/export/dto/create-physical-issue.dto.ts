import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreatePhysicalIssueDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The confirmed recipient receiving the physical issue',
  })
  @IsUUID()
  recipient_id!: string;
}
