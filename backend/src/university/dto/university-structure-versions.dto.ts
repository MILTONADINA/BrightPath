import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

/**
 * features/feature-62 FR-016 / FR-017 DTOs. The global ValidationPipe runs with
 * whitelist + forbidNonWhitelisted, so tenant_id, organization_id, grant or
 * dean fields in a body are rejected: the leaf comes from the scoped faculty or
 * department row, and a version carries no authority.
 */

const CODE_PATTERN = /^[A-Za-z0-9_-]{1,50}$/;

export class InstitutionModelVersionPageQueryDto {
  @ApiPropertyOptional({
    description: 'Keyset cursor: the last version_no of the previous page.',
  })
  @IsOptional()
  @Matches(/^[1-9][0-9]{0,8}$/)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class InstitutionModelFacultyVersionCreateDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'The version this draft supersedes. Omit only for the first version; a stale base answers 409 TERTIARY.VERSION.CONFLICT.',
  })
  @IsOptional()
  @IsUUID()
  base_version_id?: string | null;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @Length(1, 255)
  faculty_name!: string;

  @ApiProperty({ maxLength: 50, pattern: CODE_PATTERN.source })
  @Matches(CODE_PATTERN)
  faculty_code!: string;

  @ApiPropertyOptional({ type: String, maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string | null;
}

export class InstitutionModelDepartmentVersionCreateDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  base_version_id?: string | null;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @Length(1, 255)
  department_name!: string;

  @ApiProperty({ maxLength: 50, pattern: CODE_PATTERN.source })
  @Matches(CODE_PATTERN)
  department_code!: string;

  @ApiPropertyOptional({ type: String, maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Exact published same-leaf faculty version. Required by a parented structure model; optional in a flat one.',
  })
  @IsOptional()
  @IsUUID()
  faculty_version_id?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Exact published same-leaf parent department version, only where the structure rule allows nesting.',
  })
  @IsOptional()
  @IsUUID()
  parent_department_version_id?: string | null;
}

export class InstitutionModelVersionPublishDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;
}

export class InstitutionModelFacultyVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid', description: 'Stable faculty identity.' })
  stable_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  supersedes_id!: string | null;
  @ApiProperty() faculty_name!: string;
  @ApiProperty() faculty_code!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty({ enum: ['draft', 'published'] }) publication_state!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  published_at!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({
    enum: ['none'],
    description: 'A structure version never grants access or authority.',
  })
  authority_effect!: 'none';
}

export class InstitutionModelDepartmentVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) stable_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  supersedes_id!: string | null;
  @ApiProperty() department_name!: string;
  @ApiProperty() department_code!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty({ enum: ['flat', 'parented'] }) structure_model!: string;
  @ApiProperty() structure_rule_ref!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  faculty_version_id!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  parent_department_version_id!: string | null;
  @ApiProperty({ enum: ['draft', 'published'] }) publication_state!: string;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  published_at!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ enum: ['none'] }) authority_effect!: 'none';
}

export class InstitutionModelVersionPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class InstitutionModelFacultyVersionPageDto {
  @ApiProperty({ type: [InstitutionModelFacultyVersionDto] })
  data!: InstitutionModelFacultyVersionDto[];
  @ApiProperty({ type: InstitutionModelVersionPageMetaDto })
  meta!: InstitutionModelVersionPageMetaDto;
}

export class InstitutionModelDepartmentVersionPageDto {
  @ApiProperty({ type: [InstitutionModelDepartmentVersionDto] })
  data!: InstitutionModelDepartmentVersionDto[];
  @ApiProperty({ type: InstitutionModelVersionPageMetaDto })
  meta!: InstitutionModelVersionPageMetaDto;
}
