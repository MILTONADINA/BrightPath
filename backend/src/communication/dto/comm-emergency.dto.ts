import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * features/feature-09 FR-003 / US-09.3 (BP-COMMS-EMERGENCY-001). Request and response
 * bodies of the separately activated emergency communication workflow. Every mutation
 * carries an intent_id and the school (organization) it acts in. No body carries a
 * priority, role or channel field: none of those can manufacture emergency authority.
 */

class CommEmergencyScopedStepDto {
  @ApiProperty({ description: 'Idempotency key for this step', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The school (organization) the incident belongs to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;
}

class CommEmergencyTemplatedStepDto extends CommEmergencyScopedStepDto {
  @ApiPropertyOptional({
    type: String,
    description:
      'Key of a school-approved emergency template; no template is approved yet (LB-07)',
    maxLength: 64,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  template_key?: string | null;

  @ApiPropertyOptional({
    description:
      'Incident claims the message would make. Safety, police presence, closure and next-update claims are refused without current incident evidence.',
    type: [String],
    maxItems: 10,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  claims?: string[];
}

export class CommEmergencyInitiateDto extends CommEmergencyTemplatedStepDto {
  @ApiProperty({
    description:
      'Reference to the named emergency authority the initiator acts under',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  authority_ref!: string;

  @ApiProperty({
    description: 'Lawful purpose code of the emergency communication',
    maxLength: 64,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  purpose_code!: string;
}

export class CommEmergencyConfirmDto extends CommEmergencyScopedStepDto {}

export class CommEmergencyExceptionDto extends CommEmergencyScopedStepDto {
  @ApiProperty({
    description:
      'Why a second confirmer could not be obtained (for example an absent confirmer)',
    minLength: 10,
    maxLength: 1000,
  })
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  reason!: string;
}

export class CommEmergencyEscalateDto extends CommEmergencyTemplatedStepDto {
  @ApiProperty({
    description: 'Named recipients of this escalation (at most 100 per step)',
    type: [String],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  recipient_ids!: string[];

  @ApiProperty({
    description:
      'Reference to the rehearsed manual fallback path used for unreachable recipients',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  manual_fallback_ref!: string;
}

export class CommEmergencyAcknowledgeDto extends CommEmergencyScopedStepDto {}

export class CommEmergencyCancelDto extends CommEmergencyScopedStepDto {
  @ApiProperty({
    description: 'Why the alert is cancelled (for example a false alert)',
    maxLength: 1000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  reason!: string;
}

export class CommEmergencyCloseDto extends CommEmergencyScopedStepDto {
  @ApiProperty({
    description: 'Reference to the after-action review record',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  after_action_ref!: string;
}

export class CommEmergencyIncidentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({
    enum: [
      'initiated',
      'confirmed',
      'escalated',
      'acknowledged',
      'cancelled',
      'closed',
    ],
  })
  state!: string;
  @ApiProperty() purpose_code!: string;
  @ApiProperty({ type: String, nullable: true }) template_key!: string | null;
  @ApiProperty({ description: 'Distinct confirmers other than the initiator' })
  confirmations!: number;
  @ApiProperty({ type: String, nullable: true })
  exception_reason!: string | null;
  @ApiProperty({ type: String, nullable: true })
  after_action_ref!: string | null;
  @ApiProperty() created_at!: Date;
  @ApiProperty() updated_at!: Date;
}

export class CommEmergencyStepResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) incident_id!: string;
  @ApiProperty() seq!: number;
  @ApiProperty({
    enum: [
      'INITIATE',
      'CONFIRM',
      'EXCEPTION',
      'ESCALATE',
      'ACKNOWLEDGE',
      'CANCEL',
      'CLOSE',
    ],
  })
  kind!: string;
  @ApiProperty({ description: 'Incident state after this step' })
  state!: string;
  @ApiProperty() created_at!: Date;
}
