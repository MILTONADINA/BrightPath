import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsString, Length, Matches, Max, Min } from 'class-validator';

/**
 * BP-SCHOOL-RENAME-001: a display-name version only. Unknown fields (archive,
 * parent, tenant or identity) are rejected by the global whitelist pipe.
 */
export class TenancyLifecycleRenameSchoolDto {
  @ApiProperty({ minLength: 1, maxLength: 255 })
  @IsString()
  @Length(1, 255)
  display_name!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Current display-name version (0 when none recorded yet)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(/^[A-Za-z0-9._:-]{1,128}$/)
  intent_id!: string;
}
