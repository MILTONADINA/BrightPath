import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

/**
 * BP-SCHOOL-ARCHIVE-001 (feature 36 FR-013): archive one leaf school as its
 * own catalogued transition. The body carries only the reason and intent;
 * rename, parent, tenant and identity fields are rejected by the global
 * whitelist pipe, so a rename replay can never archive and vice versa.
 */
export class TenancyLifecycleArchiveSchoolDto {
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(/^[A-Za-z0-9._:-]{1,128}$/)
  intent_id!: string;
}

/** The one append-only archive fact (response). Nothing is deleted. */
export class TenancyLifecycleSchoolArchiveResponseDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Server effect id of the archive',
  })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Archived leaf organization id' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Its paired school profile id' })
  school_id!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ format: 'date-time' })
  archived_at!: Date;

  @ApiProperty({
    type: [String],
    description:
      'The only new operations the archive blocks; every other path, history and recovery stays available',
  })
  blocked_operations!: string[];

  @ApiProperty()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  actor_id!: string;
}
