import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PageWindowQueryDto } from '../../common/dto/page-window.dto';
import { STUDENT_STATUSES } from './update-student-status.dto';

/** GET /students/counseling/sessions - one DTO for every key (forbidNonWhitelisted). */
export class CounselingSessionsQueryDto extends PageWindowQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by student' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Filter by counselor staff member',
  })
  @IsOptional()
  @IsUUID()
  counselorId?: string;
}

/** GET /students/count. */
export class StudentCountQueryDto {
  @ApiPropertyOptional({
    description: 'Student status to count (default: all)',
    enum: STUDENT_STATUSES,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(STUDENT_STATUSES)
  enrollment_status?: string;
}
