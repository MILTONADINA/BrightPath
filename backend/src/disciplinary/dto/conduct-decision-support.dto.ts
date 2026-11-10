import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-016: the closed set of incident-derived fields a decision-support proposal
 * may name as its sources. Labels (dangerousness, risk score) are not members
 * and are refused by validation before any service runs.
 */
export const DECISION_SUPPORT_SOURCE_FIELDS = [
  'severity_category',
  'prior_allegation_count',
  'incident_type',
  'incident_date',
] as const;

export type DecisionSupportSourceField =
  (typeof DECISION_SUPPORT_SOURCE_FIELDS)[number];

/** FR-016: a human-readable proposal request. The proposal decides nothing. */
export class CreateDecisionSupportDto {
  @ApiProperty({
    description: 'Human-readable explanation of why the proposal is offered',
    maxLength: 2000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  explanation!: string;

  @ApiProperty({
    description: 'Closed list of the incident fields the proposal draws on',
    enum: DECISION_SUPPORT_SOURCE_FIELDS,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(DECISION_SUPPORT_SOURCE_FIELDS.length)
  @IsIn(DECISION_SUPPORT_SOURCE_FIELDS, { each: true })
  source_fields!: DecisionSupportSourceField[];
}
