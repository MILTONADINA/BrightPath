import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class GuardianListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Organization (school) scope' })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
