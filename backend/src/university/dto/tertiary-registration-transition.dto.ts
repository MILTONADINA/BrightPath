import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * FR-009 / BP-BLUEPRINT-0508-001: body shared by the correct, drop and withdraw
 * transitions. Each route is one distinct, idempotent, versioned transition.
 */
export class RegistrationTransitionDto {
  @ApiProperty({ description: 'Idempotency key for this transition intent' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  semester!: number;

  @ApiProperty({
    minimum: 0,
    description:
      'Registration version the caller based this transition on (aggregates plus transitions for the learner, year and semester)',
  })
  @IsInt()
  @Min(0)
  base_version!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Offering acted on (drop, withdraw) or given up (correct)',
  })
  @IsUUID()
  offering_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Replacement offering; required for correct only',
  })
  @IsOptional()
  @IsUUID()
  target_offering_id?: string;

  @ApiProperty({
    minimum: 0,
    description:
      'Enrolled count the caller observed on the offering the transition acts on (the target for correct). A later change refuses the transition; it is a staleness token, never an authority input.',
  })
  @IsInt()
  @Min(0)
  capacity_version!: number;
}

/**
 * FR-009 / BP-BLUEPRINT-0508-001: body of the drop and swap transitions. It adds
 * the optional late permission that lets a post-deadline drop or swap proceed
 * under the exact published override policy that permission names. Add,
 * correct and withdraw keep the plain body and never take a late permission.
 */
export class TertiaryRegistrationLateTransitionDto extends RegistrationTransitionDto {
  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Approved late permission or accommodation bound to this learner, offering, swap target and transition kind. Honoured only after the add/drop deadline together with a published override policy; otherwise the request is refused.',
  })
  @IsOptional()
  @IsUUID()
  late_permission_id?: string;
}
