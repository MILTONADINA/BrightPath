import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/** Validated filters for the platform tenant directory. */
export class PlatformPaginationQueryDto extends PaginationQueryDto {
  limit = 100;
}

export class PlatformTenantsQueryDto extends PlatformPaginationQueryDto {
  @ApiPropertyOptional({ description: 'Case-insensitive tenant name search' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}
