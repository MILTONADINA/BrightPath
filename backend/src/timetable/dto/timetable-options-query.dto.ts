import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class TimetableTeacherOptionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Search timetable teachers by name or staff number',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}
