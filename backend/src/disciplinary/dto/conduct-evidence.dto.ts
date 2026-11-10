import { IsIn, IsUUID, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export const EVIDENCE_REFERENCE_TYPES = [
  'document',
  'image',
  'statement_reference',
  'other',
] as const;

export const CUSTODY_CHANGE_KINDS = [
  'quarantined',
  'released',
  'correction_appended',
] as const;

const SHA256_HEX = /^[0-9a-f]{64}$/;

/**
 * FR-005: registers a typed reference to an evidence object. The bytes are not
 * accepted; the digest identifies the object. The custodian and instant are
 * server-derived from the authenticated actor and the clock.
 */
export class RegisterEvidenceDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay with it yields one item',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Typed reference class of the evidence',
    enum: EVIDENCE_REFERENCE_TYPES,
  })
  @IsIn(EVIDENCE_REFERENCE_TYPES)
  reference_type!: (typeof EVIDENCE_REFERENCE_TYPES)[number];

  @ApiProperty({
    description: 'SHA-256 hex digest of the evidence object',
    pattern: '^[0-9a-f]{64}$',
  })
  @Matches(SHA256_HEX)
  object_digest!: string;
}

/** FR-005: appends a custody change (quarantine, release or correction). */
export class AppendCustodyDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay with it appends once',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Custody change kind',
    enum: CUSTODY_CHANGE_KINDS,
  })
  @IsIn(CUSTODY_CHANGE_KINDS)
  kind!: (typeof CUSTODY_CHANGE_KINDS)[number];

  @ApiProperty({
    description:
      'SHA-256 hex digest of the object as it stands after this change; a correction carries the corrected digest',
    pattern: '^[0-9a-f]{64}$',
  })
  @Matches(SHA256_HEX)
  object_digest!: string;
}

/** FR-005: the digest the requester presents for disclosure. */
export class DisclosureQueryDto {
  @ApiProperty({
    description: 'SHA-256 hex digest the requester holds for the object',
    pattern: '^[0-9a-f]{64}$',
  })
  @Matches(SHA256_HEX)
  digest!: string;
}
