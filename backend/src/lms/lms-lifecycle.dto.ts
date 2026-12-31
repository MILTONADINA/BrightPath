import { ApiProperty, IntersectionType } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { LmsHistoryWindowDto } from './lms-history-page';

export class LmsSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  schoolId!: string;
}

/** Version history: at most 100 rows a page. */
export class LmsHistoryQueryDto extends IntersectionType(
  LmsSchoolQueryDto,
  LmsHistoryWindowDto,
) {}

export class LmsVersionReceiptDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
}
