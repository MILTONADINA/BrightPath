import { ApiProperty } from '@nestjs/swagger';
import {
  CAPSTONE_AUTHORITIES,
  CAPSTONE_STEPS,
  type CapstoneStep,
} from '../research-capstone.helper';

/** The activity verdict under the capstone rule (FR-020). */
export class ResearchCapstoneActivityDto {
  @ApiProperty()
  allowed!: boolean;

  @ApiProperty({
    nullable: true,
    enum: ['RULE_NOT_CONFIGURED', 'AUTHORITY_MISSING'],
    description: 'Why the activity is blocked; null when allowed',
  })
  code!: 'RULE_NOT_CONFIGURED' | 'AUTHORITY_MISSING' | null;

  @ApiProperty({
    enum: CAPSTONE_AUTHORITIES,
    isArray: true,
    description: 'Required authorities not held',
  })
  missing!: string[];
}

/** Response for GET /university/research/:id/capstone (FR-020 / FR-021 / US-77.12). */
export class ResearchCapstoneStatusDto {
  @ApiProperty({ format: 'uuid' })
  project_id!: string;

  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'Version of the capstone rule in force; null when none is current',
  })
  rule_version!: string | null;

  @ApiProperty({
    description: 'State of each step: done, open or pending a predecessor',
    example: Object.fromEntries(CAPSTONE_STEPS.map((step) => [step, 'open'])),
    type: 'object',
    additionalProperties: { type: 'string', enum: ['done', 'open', 'pending'] },
  })
  steps!: Record<CapstoneStep, 'done' | 'open' | 'pending'>;

  @ApiProperty({ type: ResearchCapstoneActivityDto })
  activity!: ResearchCapstoneActivityDto;

  @ApiProperty({
    description:
      'True only when the published rule includes the assessment and an approved result exists',
  })
  award_contributes!: boolean;
}
