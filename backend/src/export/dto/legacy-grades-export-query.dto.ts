import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';
import { LegacyExportQueryDto } from './legacy-export-query.dto';

/** Grade filters narrow the lifecycle grant; they never select tenant or school. */
export class LegacyGradesExportQueryDto extends LegacyExportQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsUUID()
  termId?: string;
}
