import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DocumentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  document_type!: string;

  @ApiProperty({
    description: 'Empty; obtain a signed URL from the download route.',
  })
  file_url!: string;

  @ApiProperty()
  file_name!: string;

  @ApiProperty()
  file_size!: number;

  @ApiProperty()
  mime_type!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  folder!: string | null;

  @ApiProperty({ type: [String] })
  tags!: string[];

  @ApiProperty()
  is_public!: boolean;

  @ApiProperty({ format: 'uuid' })
  uploaded_by!: string;

  @ApiProperty()
  access_level!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  related_entity_type!: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  related_entity_id!: string | null;

  @ApiProperty()
  version!: number;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  parent_document_id!: string | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;
}

export class DocumentPageInfoDto {
  @ApiProperty({ minimum: 1 })
  page!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty({ minimum: 0 })
  total!: number;

  @ApiProperty()
  hasMore!: boolean;
}

export class DocumentListResponseDto {
  @ApiProperty({ type: [DocumentResponseDto] })
  items!: DocumentResponseDto[];

  @ApiProperty({ type: DocumentPageInfoDto })
  pageInfo!: DocumentPageInfoDto;
}

export class DocumentDownloadResponseDto {
  @ApiProperty({ format: 'uri' })
  url!: string;
}

export class DocumentAccessLogResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  document_id!: string;

  @ApiProperty({ format: 'uuid' })
  user_id!: string;

  @ApiProperty({ enum: ['viewed', 'downloaded', 'shared', 'deleted'] })
  action!: 'viewed' | 'downloaded' | 'shared' | 'deleted';

  @ApiPropertyOptional({ type: String, nullable: true })
  ip_address!: string | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}
