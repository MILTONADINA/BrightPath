import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  PROPOSAL_TRANSITIONS,
  type ProposalProvenance,
  type ProposalTransition,
} from '../research-proposal-version.helper';

/** Body for POST /university/research/:id/proposal-versions. */
export class CreateProposalVersionDto {
  @ApiProperty({
    description: 'Idempotency key for this proposal version',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Version the author read. A stale base is refused with RESEARCH.VERSION.CONFLICT, never forked.',
    minimum: 0,
    example: 0,
  })
  @IsInt()
  @Min(0)
  @Max(100000)
  base_version!: number;

  @ApiProperty({
    description: 'SHA-256 hex digest of the proposal content',
    example: 'a'.repeat(64),
  })
  @Matches(/^[a-f0-9]{64}$/)
  content_digest!: string;

  @ApiProperty({
    description: 'Transition this version records',
    enum: PROPOSAL_TRANSITIONS,
  })
  @IsIn(PROPOSAL_TRANSITIONS as readonly string[])
  transition!: ProposalTransition;

  @ApiPropertyOptional({
    description:
      'Provenance of the content (authored in BrightPath by default)',
    enum: ['AUTHORED', 'IMPORTED'],
  })
  @IsOptional()
  @IsIn(['AUTHORED', 'IMPORTED'])
  provenance?: ProposalProvenance;
}

/** Query for GET /university/research/:id/proposal-versions (paginated, max 100). */
export class ListProposalVersionsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    minimum: 1,
    description: 'next_cursor of the previous page: versions above it',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  cursor?: number;
}
