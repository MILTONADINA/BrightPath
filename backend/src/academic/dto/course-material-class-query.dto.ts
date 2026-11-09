import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Query for GET /academic/materials (one class). Only `classId`, `limit` and
 * `after` (cursor = last material id of the previous page) are honoured; the
 * shared PaginationQueryDto's before/page/sort would be published but ignored.
 * `classId` lives on this DTO because the handler binds a single @Query():
 * under the global forbidNonWhitelisted pipe a second DTO would reject it.
 */
export class CourseMaterialClassQueryDto extends OmitType(PaginationQueryDto, [
  'before',
  'page',
  'sort',
] as const) {
  @ApiProperty({ description: 'Class section UUID' })
  @IsOptional()
  @IsString()
  classId?: string;
}
