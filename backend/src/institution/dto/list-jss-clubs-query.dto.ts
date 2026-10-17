import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class ListJssClubsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter clubs by category' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  @ApiPropertyOptional({ description: 'Search club name or description' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}
