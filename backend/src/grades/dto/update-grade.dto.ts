import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';
import { CreateGradeDto } from './create-grade.dto';

export class UpdateGradeDto extends PartialType(CreateGradeDto) {
  @ApiPropertyOptional({
    description:
      'The grade updated_at the editor last read (base version). The save is refused with 409 GRADE.STALE_BASE_VERSION when the grade changed since, and nothing is written.',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString()
  base_version?: string;
}
