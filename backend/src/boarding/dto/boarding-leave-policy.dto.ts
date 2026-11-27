import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Length } from 'class-validator';

/** Publishes a leave policy version for a school (BP-BOARDING-LEAVE-APPROVE-001). */
export class ConfigureLeavePolicyDto {
  @ApiProperty({
    description: 'School (organization) the leave policy applies to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Client-generated idempotency key',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      "Reference to the school's signed leave policy document (LB-07); the platform stores the reference, not policy text",
    maxLength: 120,
  })
  @IsString()
  @Length(1, 120)
  policy_reference!: string;
}
