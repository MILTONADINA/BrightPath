import { ApiProperty, IntersectionType } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { PageWindowQueryDto } from '../common/dto/page-window.dto';

export class LmsSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  schoolId!: string;
}

/** Version history: at most 100 rows a page. */
export class LmsHistoryQueryDto extends IntersectionType(
  LmsSchoolQueryDto,
  PageWindowQueryDto,
) {}

export class LmsVersionReceiptDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
}
