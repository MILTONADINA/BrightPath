import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/** The values a ceremony quotes; see conduct-authority-mandate.helper.ts. */
export class ConductCeremonyMandateDto {
  @ApiProperty({ format: 'uuid' }) authority_grant_id!: string;
  @ApiProperty() authority_version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  policy_version_id!: string | null;
  @ApiProperty() mfa_required!: boolean;
}

export class ConductPurposeGrantRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) principal_id!: string;
  @ApiProperty({ type: String, nullable: true }) principal_name!: string | null;
  @ApiProperty() partition!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The one record of a record grant; null is the whole school',
  })
  record_label!: string | null;
  @ApiProperty() reason_code!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: Date | null;
  @ApiProperty() renewed!: boolean;
}

export class ConductPurposeGrantPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [ConductPurposeGrantRowDto], maxItems: 100 })
  @Type(() => ConductPurposeGrantRowDto)
  data!: ConductPurposeGrantRowDto[];

  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;

  @ApiProperty({ type: ConductCeremonyMandateDto, nullable: true })
  @Type(() => ConductCeremonyMandateDto)
  ceremony!: ConductCeremonyMandateDto | null;
}

export class ConductAuthorityCandidateDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class ConductAuthorityCandidatePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [ConductAuthorityCandidateDto], maxItems: 100 })
  @Type(() => ConductAuthorityCandidateDto)
  data!: ConductAuthorityCandidateDto[];

  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;
}
