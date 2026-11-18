import {
  IsDateString,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SUPPORT_PURPOSE } from '../support-grant.helper';

/** FR-024: grant one grantee a minimum-purpose read of a learner's support plan. */
export class CreateSupportGrantDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The one user the grant is for' })
  @IsUUID()
  grantee_id!: string;

  @ApiProperty({
    enum: [SUPPORT_PURPOSE],
    description: 'Only the support_plan_delivery purpose exists for this grant',
  })
  @IsIn([SUPPORT_PURPOSE])
  purpose!: typeof SUPPORT_PURPOSE;

  @ApiProperty({ format: 'date-time', description: 'Grant expiry (after now)' })
  @IsDateString()
  expires_at!: string;
}

/** FR-024: append one support plan entry for a learner. */
export class RecordSupportPlanDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 4000 })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  plan_body!: string;
}
