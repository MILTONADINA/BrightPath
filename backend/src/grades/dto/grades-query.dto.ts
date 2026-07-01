import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

// Extends PaginationQueryDto so page/limit/after/before/sort are whitelisted on
// the SAME DTO. The handler must bind a single @Query() — two @Query() DTOs with
// forbidNonWhitelisted make each reject the other's params (e.g. PaginationQueryDto
// rejected `classId` → 400, killing the teacher class-grades read).
export class GradesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Tenant ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({ description: 'Filter by student', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Filter by subject', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Filter by class', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Filter by term', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  termId?: string;

  @ApiPropertyOptional({ description: 'Filter by assessment', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  assessmentId?: string;
}

export class GradeStatisticsQueryDto {
  @ApiPropertyOptional({ description: 'Tenant ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({ description: 'Class ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Subject ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Assessment ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  assessmentId?: string;
}
