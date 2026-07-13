import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';

/** Body for POST /grades/students/:studentId/gpa/calculate. */
export class CalculateGpaDto {
  @ApiPropertyOptional({
    description: 'Restrict the calculation to one semester/term',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  termId?: string;

  @ApiPropertyOptional({
    description: 'GPA flavour to report',
    enum: ['term', 'cumulative', 'major'],
  })
  @IsOptional()
  @IsIn(['term', 'cumulative', 'major'])
  gpaType?: 'term' | 'cumulative' | 'major';
}
