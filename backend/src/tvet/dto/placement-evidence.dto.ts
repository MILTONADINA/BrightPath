import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import {
  PLACEMENT_EVIDENCE_CLASSES,
  PLACEMENT_SUBJECT_KINDS,
  PlacementEvidenceClass,
  PlacementSubjectKind,
} from '../tvet-placement-evidence.helper';

/** POST /tvet/placement-evidence body (feature-92 FR-001/FR-002). */
export class RecordPlacementEvidenceDto {
  @ApiProperty({ enum: PLACEMENT_SUBJECT_KINDS })
  @IsIn([...PLACEMENT_SUBJECT_KINDS])
  subject_kind!: PlacementSubjectKind;

  @ApiProperty({
    description: 'Industry site id (site) or placement id (plan)',
    format: 'uuid',
  })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ enum: PLACEMENT_EVIDENCE_CLASSES })
  @IsIn([...PLACEMENT_EVIDENCE_CLASSES])
  evidence_class!: PlacementEvidenceClass;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Next version for this subject and class (current + 1)',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiProperty({
    required: false,
    format: 'uuid',
    description: 'Owner as a user (data only; never grants authority)',
  })
  @IsOptional()
  @IsUUID()
  owner_user_id?: string;

  @ApiProperty({
    required: false,
    maxLength: 64,
    description: 'Owner as a role label (data only)',
  })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  owner_role?: string;

  @ApiProperty({ description: 'Validity start (ISO 8601)' })
  @IsDateString()
  valid_from!: string;

  @ApiProperty({
    description: 'Validity end (ISO 8601); expired when <= server now',
  })
  @IsDateString()
  valid_until!: string;

  @ApiProperty({
    maxLength: 128,
    description: 'Content digest of the evidence document',
  })
  @IsString()
  @Length(1, 128)
  digest!: string;
}

/** POST /tvet/placement-requirements body (feature-92 FR-001). */
export class PublishPlacementRequirementDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Programme whose version this governs',
  })
  @IsUUID()
  program_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Next requirement version (current + 1)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  requirement_version!: number;

  @ApiProperty({
    description: 'Whether this programme version requires a placement',
  })
  @IsBoolean()
  placement_required!: boolean;
}
