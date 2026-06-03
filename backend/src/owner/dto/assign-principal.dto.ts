import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignPrincipalDto {
  @ApiProperty({ description: 'User ID to assign as principal' })
  @IsString()
  userId!: string;
}
