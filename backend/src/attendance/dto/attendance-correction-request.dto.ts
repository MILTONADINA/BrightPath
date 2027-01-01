import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { REGISTER_MARK_STATUSES } from './attendance-register-correction.dto';

/** Approve or reject one waiting correction. */
export class DecideCorrectionRequestDto {
  @ApiProperty({ format: 'uuid', description: 'Client intent of the decision' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision!: 'approve' | 'reject';

  @ApiProperty({
    minimum: 1,
    description: 'version_no of the mark the approver reviewed',
  })
  @IsInt()
  @Min(1)
  base_version_no!: number;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;
}

export class CorrectionPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The nextCursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class CorrectionRequestViewDto {
  @ApiProperty({ format: 'uuid' }) request_id!: string;
  @ApiProperty({ format: 'uuid' }) record_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() base_version_no!: number;
  @ApiProperty({ enum: REGISTER_MARK_STATUSES }) base_status!: string;
  @ApiProperty({ enum: REGISTER_MARK_STATUSES }) status!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ enum: ['pending', 'approved', 'rejected'] }) state!: string;
  @ApiProperty({ format: 'uuid' }) requested_by!: string;
  @ApiProperty({ format: 'date-time' }) requested_at!: string;
}
