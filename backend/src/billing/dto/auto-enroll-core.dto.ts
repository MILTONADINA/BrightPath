import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/** Auto-enroll a student into every core subject in the catalog. */
export class AutoEnrollCoreDto {
  @ApiPropertyOptional({ format: 'uuid', description: "Student's class id" })
  @IsOptional()
  @IsUUID()
  classId?: string;
}
