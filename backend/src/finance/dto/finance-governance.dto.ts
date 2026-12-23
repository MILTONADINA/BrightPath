import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsObject,
  IsString,
  IsUUID,
  MaxLength,
  ValidateBy,
  ValidateIf,
} from 'class-validator';
import type { Prisma } from '@prisma/client';
import {
  FINANCE_GOVERNANCE_FAMILIES,
  type FinanceGovernanceFamily,
  isGovernanceContentShape,
} from '../finance-governance-contract.helper';

export class FinanceGovernanceDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: FINANCE_GOVERNANCE_FAMILIES })
  @IsIn(FINANCE_GOVERNANCE_FAMILIES)
  family!: FinanceGovernanceFamily;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  subject_ref!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'School-authored fields; unknown fields are refused',
  })
  @IsObject()
  @ValidateBy({
    name: 'governanceContentShape',
    validator: { validate: isGovernanceContentShape },
  })
  content!: Prisma.JsonObject;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class FinanceGovernancePublicationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  draft_id!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  expected_previous_id!: string | null;

  @ApiProperty({ enum: ['PUBLISH', 'RETIRE'] })
  @IsIn(['PUBLISH', 'RETIRE'])
  event_kind!: 'PUBLISH' | 'RETIRE';

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_to!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  evidence_ref!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  provenance_ref!: string;
}
