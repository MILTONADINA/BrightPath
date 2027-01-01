import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  Matches,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/** Body for POST /university/research/staff/:staffId/qualifications (FR-033). */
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

/** Body for POST /university/research/staff/:staffId/conflicts (FR-034). */
export class RecordSupervisorConflictDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Learner or staff record of the same school',
  })
  @IsUUID()
  person_id!: string;
}

export class EndSupervisionDto {
  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(1000)
  reason!: string;
}
export class SupervisorQualificationView {
  @ApiProperty() pending!: boolean;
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

export class SupervisorChoicesQuery {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class SupervisorPersonChoice {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() label!: string;
}

export class SupervisorChoicesView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [SupervisorPersonChoice] })
  staff!: SupervisorPersonChoice[];
  @ApiProperty({ type: [SupervisorPersonChoice] })
  learners!: SupervisorPersonChoice[];
  @ApiProperty({ type: [String] }) codes!: string[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class SupervisorProjectChoice extends SupervisorPersonChoice {
  @ApiProperty() version!: number;
}
export class SupervisorProjectPage {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [SupervisorProjectChoice] })
  projects!: SupervisorProjectChoice[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
export class SupervisorAssignmentQuery {
  @ApiProperty({ format: 'uuid' }) @IsUUID() supervisor_id!: string;
}
export class ActiveAssignmentView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() role!: string;
}
export class ActiveAssignmentList {
  @ApiProperty({ type: [ActiveAssignmentView] }) items!: ActiveAssignmentView[];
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
