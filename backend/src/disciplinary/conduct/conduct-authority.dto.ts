import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { CONDUCT_PARTITIONS } from './conduct-disclosure.policy';
import type { ConductPartition } from './conduct-disclosure.policy';

export const ASSIGNABLE_CONDUCT_CAPABILITIES = [
  'conduct_safety_authority',
  'conduct_retention_operator',
] as const;
export type AssignableConductCapability =
  (typeof ASSIGNABLE_CONDUCT_CAPABILITIES)[number];

/** Caller-supplied references are preconditions, never proof of authority. */
export class ConductAuthorityCeremonyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Exact current school-named approver grant',
  })
  @IsUUID()
  authority_grant_id!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  expected_authority_version!: number;

  @ApiProperty({
    format: 'uuid',
    description:
      'Exact school policy version bound into the approver grant purpose',
  })
  @IsUUID()
  policy_version_id!: string;

  @ApiProperty({
    minimum: 0,
    description: '0 for initial creation; exact current version otherwise',
  })
  @IsInt()
  @Min(0)
  expected_version!: number;

  @ApiProperty({ pattern: '^[a-z0-9_]+$', maxLength: 100 })
  @Matches(/^[a-z0-9_]+$/)
  @MaxLength(100)
  reason_code!: string;
}

export class IssueConductPurposeDto extends ConductAuthorityCeremonyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  principal_id!: string;

  @ApiProperty({ enum: CONDUCT_PARTITIONS })
  @IsIn(CONDUCT_PARTITIONS)
  partition!: ConductPartition;

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  expires_at!: string;
}

export class RenewConductPurposeDto extends ConductAuthorityCeremonyDto {
  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  expires_at!: string;
}

export class AppointConductAuthorityDto extends ConductAuthorityCeremonyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  principal_id!: string;

  @ApiProperty({ enum: ASSIGNABLE_CONDUCT_CAPABILITIES })
  @IsIn(ASSIGNABLE_CONDUCT_CAPABILITIES)
  capability!: AssignableConductCapability;
}

/** Only a minimal receipt is public; never expose policy mandates or audit internals. */
export class ConductAuthorityReceiptDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;
}
