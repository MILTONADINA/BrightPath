import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { FileIngestState } from '../file-ingest-state';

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
