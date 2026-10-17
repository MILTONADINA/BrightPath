import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PlatformPaginationQueryDto } from './platform-tenants-query.dto';

export class SupportTicketsQueryDto extends PlatformPaginationQueryDto {
  limit = 50;

  @ApiPropertyOptional({ enum: ['open', 'in_progress', 'resolved', 'closed'] })
  @IsOptional()
  @IsIn(['open', 'in_progress', 'resolved', 'closed'])
  status?: string;

  @ApiPropertyOptional({
    description: 'Search ticket subject, description, or tenant',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}
