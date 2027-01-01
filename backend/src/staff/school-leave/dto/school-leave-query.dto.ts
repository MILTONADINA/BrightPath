import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class SchoolLeavePendingQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Last id of the page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
