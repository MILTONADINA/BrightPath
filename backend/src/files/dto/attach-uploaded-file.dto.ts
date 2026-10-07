import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import {
  FileIngestState,
  LEGACY_UNSCANNED_POLICY_VERSION,
} from '../file-ingest-state';

/**
 * INV-STORAGE-006 request body: business evidence is attached by the opaque
 * id returned by POST /files/confirm — never by a path, URL or raw bytes.
 */
export class AttachUploadedFileDto {
  @ApiProperty({
    description:
      "Opaque id of the caller's own confirmed upload (POST /files/confirm). " +
      'It must be usable; FILE.NOT_READY (409) is retryable, FILE.REJECTED ' +
      '(422) is final, FILE.ALREADY_ATTACHED (409) means it is bound elsewhere.',
    format: 'uuid',
    example: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
  })
  @IsUUID('4')
  fileId!: string;
}

/** What an attach returns: identity and metadata — never a path or URL. */
export class AttachedEvidenceResponseDto {
  @ApiProperty({ description: 'Business attachment row id', format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'Bound canonical file id', format: 'uuid' })
  fileId!: string;

  @ApiProperty({ description: 'Original file name', example: 'essay.pdf' })
  name!: string;

  @ApiProperty({ description: 'MIME type', example: 'application/pdf' })
  type!: string;

  @ApiProperty({ description: 'Size in bytes', example: 20480 })
  size!: number;

  @ApiProperty({
    description: 'Always usable: only an inspected file can be attached',
    enum: [FileIngestState.USABLE],
  })
  ingestState!: FileIngestState.USABLE;
}

/** One attachment as a read returns it: a capability only when servable. */
export class EvidenceFileResponseDto {
  @ApiProperty({ description: 'Business attachment row id', format: 'uuid' })
  id!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Canonical file id; null for a legacy pre-lifecycle object',
    format: 'uuid',
  })
  fileId!: string | null;

  @ApiProperty({ description: 'Original file name' })
  name!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Short-lived signed download URL, minted per read after the parent ' +
      'resource was authorized and only for a usable (or legacy) object.',
  })
  url!: string | null;

  @ApiProperty({ description: 'MIME type' })
  type!: string;

  @ApiProperty({ description: 'Size in bytes' })
  size!: number;

  @ApiProperty({
    description:
      'usable | quarantined | scan_pending | rejected for a canonical file; ' +
      `${LEGACY_UNSCANNED_POLICY_VERSION} for a pre-lifecycle object; ` +
      'unavailable when nothing may be served.',
    enum: [
      ...Object.values(FileIngestState),
      LEGACY_UNSCANNED_POLICY_VERSION,
      'unavailable',
    ],
  })
  ingestState!: string;
}
