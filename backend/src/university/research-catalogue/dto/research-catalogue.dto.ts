import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { RESEARCH_FAMILY_CANDIDATES } from '../../research-authority.helper';
import { UniversityPageQueryDto } from '../../dto/university-page.dto';

const FAMILIES = Object.keys(RESEARCH_FAMILY_CANDIDATES);
/** Non-blank, with no leading or trailing space, so one version has one spelling. */
const TRIMMED = /^\S(.*\S)?$/s;

/** Body of POST .../activations (FR-026). No start time: the database clock. */
export class ResearchCatalogueActivateDto {
  @ApiProperty({ enum: FAMILIES })
  @IsIn(FAMILIES)
  family!: string;

  @ApiProperty({ maxLength: 100, example: '2027.1' })
  @IsString()
  @MaxLength(100)
  @Matches(TRIMMED)
  profile_version!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  @Matches(TRIMMED)
  reason!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** Body of POST .../activations/:activationId/revoke (FR-027). */
export class ResearchCatalogueRevokeDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  @Matches(TRIMMED)
  reason!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** Query of GET .../activations (FR-028). */
export class ResearchCatalogueListQueryDto extends UniversityPageQueryDto {}

/** One activation and, once appended, its revocation. */
export class ResearchCatalogueActivationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: FAMILIES })
  family!: string;

  @ApiProperty()
  profile_version!: string;

  @ApiProperty({ format: 'date-time' })
  activated_at!: Date;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  activated_by!: string | null;

  @ApiProperty({ nullable: true, type: String })
  reason!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  revoked_at!: Date | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  revoked_by!: string | null;

  @ApiProperty({ nullable: true, type: String })
  revoke_reason!: string | null;

  @ApiProperty({ description: 'False once revoked' })
  live!: boolean;
}

export class ResearchCatalogueChoiceDto {
  @ApiProperty({ enum: FAMILIES })
  family!: string;

  @ApiProperty({ nullable: true, type: String })
  profile_version!: string | null;
}

/** Response of GET .../activations. */
export class ResearchCatalogueActivationPageDto {
  @ApiProperty({ type: [ResearchCatalogueChoiceDto] })
  choices!: ResearchCatalogueChoiceDto[];

  @ApiProperty({ type: [ResearchCatalogueActivationDto] })
  items!: ResearchCatalogueActivationDto[];

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty()
  limit!: number;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
}
