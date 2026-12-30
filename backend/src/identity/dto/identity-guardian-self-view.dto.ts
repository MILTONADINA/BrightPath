import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { RELATIONSHIP_PURPOSES } from '../learner-relationship.rules';

/**
 * Feature 21 guardian/payer self-view (screen row "The live learner set and
 * purposes only"; FR-001, FR-002, FR-009, FR-018 BP-BLUEPRINT-0110-R01-AC-001).
 * The request names no parent, guardian, tenant or school: all of them come
 * from the verified principal on the server.
 */

const UUID =
  '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
/** Opaque keyset cursor: `<school uuid>_<learner uuid>` of the last item. */
export const SELF_VIEW_CURSOR = new RegExp(`^${UUID}_${UUID}$`);

export class IdentityGuardianSelfViewQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque cursor from the previous page',
    maxLength: 73,
  })
  @IsOptional()
  @IsString()
  @MaxLength(73)
  @Matches(SELF_VIEW_CURSOR)
  cursor?: string;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class IdentityGuardianSelfViewLearnerDto {
  @ApiProperty({ format: 'uuid' })
  learner_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school the live relationships are held at',
  })
  organization_id!: string;

  @ApiProperty({
    enum: RELATIONSHIP_PURPOSES,
    isArray: true,
    description: 'Live, admitted relationship purposes at this school',
  })
  purposes!: string[];

  @ApiPropertyOptional({
    description:
      'Learner name; present only where the guardian purpose is live',
  })
  learner_name?: string;
}

export class IdentityGuardianSelfViewPageDto {
  @ApiProperty({ type: [IdentityGuardianSelfViewLearnerDto] })
  items!: IdentityGuardianSelfViewLearnerDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ description: 'True when no further page exists' })
  complete!: boolean;
}
