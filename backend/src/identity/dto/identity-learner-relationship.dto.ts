import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  RELATIONSHIP_PARTY_TYPES,
  RELATIONSHIP_PURPOSES,
  RELATIONSHIP_TRANSITIONS,
  type RelationshipPartyType,
  type RelationshipPurpose,
  type RelationshipTransition,
} from '../learner-relationship.rules';

/**
 * Feature 21 learner relationship request contracts (US-21.8, FR-011).
 * Tenant, school and actor never come from these bodies (FR-001); the
 * learner's school is read from the learner row inside the tenant.
 */

/** Opaque evidence reference: no free text, contact value or document body. */
const OPAQUE_REF = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export class IdentityLearnerRelationshipEstablishDto {
  @ApiProperty({
    description: 'Client intent id (zero-or-one effect)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Learner the relationship is for',
    format: 'uuid',
  })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ enum: RELATIONSHIP_PARTY_TYPES })
  @IsIn(RELATIONSHIP_PARTY_TYPES)
  party_type!: RelationshipPartyType;

  @ApiProperty({
    description: 'Guardian record or principal id',
    format: 'uuid',
  })
  @IsUUID()
  party_id!: string;

  @ApiProperty({ enum: RELATIONSHIP_PURPOSES })
  @IsIn(RELATIONSHIP_PURPOSES)
  purpose!: RelationshipPurpose;

  @ApiProperty({
    description: 'Start of the effective interval (ISO 8601 instant)',
  })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiPropertyOptional({
    description: 'Exclusive end of the effective interval',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string;

  @ApiProperty({
    description: 'Opaque reference to the verified proof',
    maxLength: 128,
  })
  @IsString()
  @MaxLength(128)
  @Matches(OPAQUE_REF)
  proof_ref!: string;

  @ApiPropertyOptional({
    description: 'Opaque consent-basis reference',
    maxLength: 128,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  @Matches(OPAQUE_REF)
  consent_basis_ref?: string;

  @ApiPropertyOptional({
    description: 'Opaque custody-restriction reference',
    maxLength: 128,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  @Matches(OPAQUE_REF)
  custody_restriction_ref?: string;
}

/** PATCH carries narrow, dispute or supersede; revoke has its own route. */
export const PATCH_RELATIONSHIP_TRANSITIONS = RELATIONSHIP_TRANSITIONS.filter(
  (t): t is Exclude<RelationshipTransition, 'revoke'> => t !== 'revoke',
);

export class IdentityLearnerRelationshipRevokeDto {
  @ApiProperty({
    description: 'Client intent id (zero-or-one effect)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Version the caller last read (compare-and-set)',
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiPropertyOptional({
    description: 'Opaque evidence reference for this transition',
    maxLength: 128,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  @Matches(OPAQUE_REF)
  evidence_ref?: string;
}

export class IdentityLearnerRelationshipTransitionDto {
  @ApiProperty({
    description: 'Client intent id (zero-or-one effect)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: PATCH_RELATIONSHIP_TRANSITIONS })
  @IsIn(PATCH_RELATIONSHIP_TRANSITIONS)
  transition!: RelationshipTransition;

  @ApiProperty({
    description: 'Version the caller last read (compare-and-set)',
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiPropertyOptional({ description: 'New exclusive end (narrow only)' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string;

  @ApiPropertyOptional({
    description: 'Opaque evidence reference for this transition',
    maxLength: 128,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  @Matches(OPAQUE_REF)
  evidence_ref?: string;
}

export class IdentityLearnerRelationshipListQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque cursor from the previous page',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ enum: RELATIONSHIP_PURPOSES })
  @IsOptional()
  @IsIn(RELATIONSHIP_PURPOSES)
  purpose?: RelationshipPurpose;
}

export class IdentityLearnerRelationshipDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ enum: RELATIONSHIP_PARTY_TYPES }) party_type!: string;
  @ApiProperty({ format: 'uuid' }) party_id!: string;
  @ApiProperty({ enum: RELATIONSHIP_PURPOSES }) purpose!: string;
  @ApiProperty() state!: string;
  @ApiProperty() effective_from!: string;
  @ApiProperty({ nullable: true, type: String }) effective_to!: string | null;
  @ApiProperty() version!: number;
}

export class IdentityLearnerRelationshipPageDto {
  @ApiProperty({ type: [IdentityLearnerRelationshipDto] })
  items!: IdentityLearnerRelationshipDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ description: 'True when no further page exists' })
  complete!: boolean;
}
