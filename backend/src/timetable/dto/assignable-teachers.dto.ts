import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { CursorListQueryDto } from '../../common/dto/cursor-list-query.dto';

export class AssignableTeacherQueryDto extends CursorListQueryDto {
  @ApiPropertyOptional({
    description: 'user_id of the last row held (meta.nextCursor)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  override after?: string = undefined;

  @ApiProperty({
    description: 'Class section whose school the list is for',
    format: 'uuid',
  })
  @IsUUID()
  classId!: string;
}

export class AssignableTeacherDto {
  @ApiProperty({
    description: 'What POST /timetables/assign-teacher takes as userId',
    format: 'uuid',
  })
  user_id!: string;

  @ApiProperty({
    description: 'Staff record at the school; null for a grant-only holder',
    type: String,
    format: 'uuid',
    nullable: true,
  })
  staff_id!: string | null;

  @ApiProperty()
  display_name!: string;
}

export class AssignableTeacherPageMetaDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

export class AssignableTeacherPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AssignableTeacherDto] })
  data!: AssignableTeacherDto[];

  @ApiProperty({ type: AssignableTeacherPageMetaDto })
  meta!: AssignableTeacherPageMetaDto;
}
