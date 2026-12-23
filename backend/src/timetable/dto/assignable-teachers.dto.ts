import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class AssignableTeacherQueryDto extends PaginationQueryDto {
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
  @ApiProperty({ type: [AssignableTeacherDto] })
  data!: AssignableTeacherDto[];

  @ApiProperty({ type: AssignableTeacherPageMetaDto })
  meta!: AssignableTeacherPageMetaDto;
}
