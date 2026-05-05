import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubscribeToPlanDto {
  @ApiProperty({ description: 'Plan identifier', format: 'uuid' })
  @IsUUID()
  planId!: string;

  @ApiPropertyOptional({
    description: 'Whether to start a trial period',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  startTrial?: boolean;
}
