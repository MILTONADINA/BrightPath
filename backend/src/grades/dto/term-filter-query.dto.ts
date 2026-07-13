import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/** Optional semester/term filter for enrollment + performance reads. */
export class TermFilterQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by term/semester',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  termId?: string;
}
