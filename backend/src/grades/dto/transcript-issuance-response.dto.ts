import { ApiProperty } from '@nestjs/swagger';

/** One step of the FR-018 issuance trail (requested -> ... -> issued). */
export class TranscriptIssuanceTransitionDto {
  @ApiProperty({
    type: String,
    enum: ['requested', 'source_frozen', 'generating', 'verified', 'issued'],
  })
  state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) at!: string;
}

/**
 * POST /grades/transcript-requests/:id/issue (`issuanceView`), first write and
 * intent replay alike. Feature 90 answers "issuance with key/version"; FR-015
 * and FR-018 name what an issuance binds: issuer, issuance time, the
 * exact-bytes digest, the verification mechanism (algorithm, key version and
 * the detached signature the verify route takes), supersession, the state
 * trail and retrieval expiry. The signed bytes are not in this body: they are
 * retrieved only through the FR-019 capability download of `id`.
 */
export class TranscriptIssuanceResponseDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    description:
      'Issuance id: the record, capability and download routes take it',
  })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) request_id!: string;
  @ApiProperty({ type: 'integer' }) issuance_no!: number;
  @ApiProperty({ type: String }) issuer_id!: string;
  @ApiProperty({ type: 'integer' }) schema_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) source_projection_id!: string;
  @ApiProperty({ type: String }) source_content_address!: string;
  @ApiProperty({ type: String }) artifact_digest!: string;
  @ApiProperty({ type: String }) algorithm!: string;
  @ApiProperty({ type: 'integer' }) key_version!: number;
  @ApiProperty({
    type: String,
    description: 'Detached signature over the exact bytes, base64',
  })
  signature!: string;
  @ApiProperty({ type: [TranscriptIssuanceTransitionDto] })
  transitions!: TranscriptIssuanceTransitionDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) issued_at!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  retrieval_expires_at!: string;
}
