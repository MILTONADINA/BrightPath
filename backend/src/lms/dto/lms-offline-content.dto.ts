import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';

const DEVICE_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const CODEC = /^[a-z0-9.]{1,16}$/;

/**
 * Feature 69:156: "Offline package: bounded projection plus manifest (version,
 * hashes, expiry)". Only the named manifest fields are specified; their wire
 * types and the projection's field vocabulary await the quiz model contract.
 */
export class LmsOfflineQuizPackageDto {
  @ApiProperty({
    type: 'object',
    description:
      'Partial feature 69 manifest; field wire types are not yet defined',
    properties: { version: {}, hashes: {}, expiry: {} },
    required: ['version', 'hashes', 'expiry'],
  })
  manifest!: { version: unknown; hashes: unknown; expiry: unknown };
}

/** School scope of an LMS offline read (ADR-006 leaf). */
export class LmsOfflineSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

/** Offline quiz package request; the device draws on the FR-012 bucket. */
export class LmsOfflineQuizPackageQueryDto extends LmsOfflineSchoolQueryDto {
  @ApiProperty({ description: 'Registered device id (opaque)' })
  @Matches(DEVICE_ID)
  device_id!: string;
}

/** Device probe for media selection (FR-004). No codec is assumed. */
export class LmsOfflineRepresentationsQueryDto extends LmsOfflineSchoolQueryDto {
  @ApiPropertyOptional({
    type: [String],
    description: 'Decoders the device reported, e.g. h264 (comma separated)',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').filter(Boolean) : value,
  )
  @IsArray()
  @ArrayMaxSize(16)
  @Matches(CODEC, { each: true })
  decoders?: string[];
}

/** Printable output request (FR-008); printing is separately authorized. */
export class LmsOfflinePrintDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Whether private data is requested in the output',
  })
  @IsBoolean()
  include_private_data!: boolean;
}

export class LmsOfflineRepresentationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() codec!: string;
  @ApiProperty() container!: string;
  @ApiProperty() byte_size!: number;
  @ApiProperty() measured_compatible!: boolean;
}

/** Measured representations plus the always-present text alternative. */
export class LmsOfflineRepresentationsDto {
  @ApiProperty({ type: [LmsOfflineRepresentationDto] })
  items!: LmsOfflineRepresentationDto[];
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  chosen_id!: string | null;
  @ApiProperty() download_offered!: boolean;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Text or transcript reference',
  })
  text_alternative_ref!: string | null;
}

/** The authorized print receipt; private data is excluded unless covered. */
export class LmsOfflinePrintReceiptDto {
  @ApiProperty({ format: 'uuid' }) material_id!: string;
  @ApiProperty() print_policy_ref!: string;
  @ApiProperty() includes_private_data!: boolean;
  @ApiProperty({ enum: ['accessible_text'] }) format!: 'accessible_text';
  @ApiPropertyOptional({ type: String, nullable: true }) text_alternative_ref!:
    string | null;
}

export class LmsOfflineClaimDto {
  @ApiProperty() operation!: string;
  @ApiProperty() verified!: boolean;
  @ApiProperty() enabled!: boolean;
  @ApiProperty({ enum: [false] }) production_ready!: false;
  @ApiProperty({ type: [String] }) blockers!: string[];
}

export class LmsOfflineJourneyEvidenceDto {
  @ApiProperty() journey!: string;
  @ApiProperty() verified!: boolean;
  @ApiProperty({ type: [String] }) failures!: string[];
}

/** Capability claims bound to scope and retained evidence (FR-009). */
export class LmsOfflineClaimsDto {
  @ApiProperty() profile_id!: string;
  @ApiProperty({ type: [LmsOfflineClaimDto] }) claims!: LmsOfflineClaimDto[];
  @ApiProperty({ type: [LmsOfflineJourneyEvidenceDto] })
  journeys!: LmsOfflineJourneyEvidenceDto[];
}
