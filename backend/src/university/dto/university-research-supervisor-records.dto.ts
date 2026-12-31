import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/** Body for POST /university/research/staff/:staffId/qualifications (FR-026). */
export class RecordSupervisorQualificationDto {
  @ApiProperty({
    description: 'Qualification code a supervision rule requires',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  code!: string;

  @ApiProperty({ format: 'date-time', description: 'A past instant' })
  @IsISO8601({ strict: true })
  valid_from!: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  valid_to?: string;
}

/** Body for POST /university/research/staff/:staffId/conflicts (FR-027). */
export class RecordSupervisorConflictDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Learner or staff record of the same school',
  })
  @IsUUID()
  person_id!: string;
}

export class SupervisorQualificationView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() code!: string;
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: Date | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class SupervisorQualificationListView {
  @ApiProperty({ type: [SupervisorQualificationView] })
  data!: SupervisorQualificationView[];
}

export class SupervisorConflictView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty({ format: 'uuid' }) person_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class SupervisorConflictListView {
  @ApiProperty({ type: [SupervisorConflictView] })
  data!: SupervisorConflictView[];
}
