import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

/** POST /tvet/attachments/:id/supervisor body (feature-92 FR-009). */
export class PlacementSupervisorAssignmentDto {
  @ApiProperty({ maxLength: 128, example: 'intent-placement-supervisor-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    enum: ['staff', 'external_contact'],
    description:
      'staff: a login that may attest. external_contact: a recorded name only (no login in release 1); it can never attest',
  })
  @IsIn(['staff', 'external_contact'])
  kind!: 'staff' | 'external_contact';

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required for kind=staff',
  })
  @ValidateIf((o: PlacementSupervisorAssignmentDto) => o.kind === 'staff')
  @IsUUID()
  staff_user_id?: string;

  @ApiPropertyOptional({
    maxLength: 255,
    description: 'Required for kind=external_contact',
  })
  @ValidateIf(
    (o: PlacementSupervisorAssignmentDto) => o.kind === 'external_contact',
  )
  @IsString()
  @Length(1, 255)
  external_contact_name?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'The assignment being replaced. Required exactly when a current assignment exists; a stale value is refused with WORKFLOW.VERSION.STALE',
  })
  @IsOptional()
  @IsUUID()
  replaces_assignment_id?: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Length(1, 1000)
  reason!: string;
}

/** POST /tvet/logbook/:id/dispute body (feature-92 FR-009). */
export class PlacementLogDisputeDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1, example: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  entry_version!: number;

  @ApiProperty({ maxLength: 128, example: 'intent-log-dispute-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Length(1, 1000)
  reason!: string;
}

/** POST /tvet/logbook-disputes/:disputeId/resolve body (feature-92 FR-009). */
export class PlacementLogDisputeResolutionDto {
  @ApiProperty({ maxLength: 128, example: 'intent-log-dispute-resolve-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    enum: ['upheld', 'dismissed'],
    description:
      'upheld keeps the entry version unattestable (it must be corrected); dismissed releases the hold',
  })
  @IsIn(['upheld', 'dismissed'])
  outcome!: 'upheld' | 'dismissed';

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Length(1, 1000)
  reason!: string;
}
