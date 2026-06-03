import { IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestDataErasureDto {
  @ApiProperty({ description: 'User identifier', format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiPropertyOptional({ description: 'Reason for data erasure request' })
  @IsOptional()
  @IsString()
  reason?: string;
}
