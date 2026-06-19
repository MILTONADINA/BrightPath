import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignPrincipalDto {
  @ApiProperty({
    description: 'User ID (UUID) to assign as principal',
    format: 'uuid',
  })
  @IsUUID()
  userId!: string;
}
