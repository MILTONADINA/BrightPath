/** Feature 55 GR-09 wire shapes. No grade or points vocabulary is defined. */
import { ApiProperty } from '@nestjs/swagger';
import {
  GovernedPageDto,
  GovernedViewDto,
} from '../../release-control/governed/governed.responses';

export class ExamResultContentDto {
  @ApiProperty({ enum: ['RECORD', 'WITHDRAW'] })
  action!: 'RECORD' | 'WITHDRAW';

  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty()
  year!: number;

  @ApiProperty({ type: Number, nullable: true })
  meanScore!: number | null;

  @ApiProperty({ type: String, nullable: true })
  grade!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  points!: number | null;

  @ApiProperty({ type: String, nullable: true })
  stream!: string | null;
}

export class ExamResultViewDto extends GovernedViewDto {
  @ApiProperty({ type: () => ExamResultContentDto })
  content!: ExamResultContentDto;
}

export class ExamResultPageDto extends GovernedPageDto {
  @ApiProperty({ type: () => [ExamResultViewDto], maxItems: 100 })
  items!: ExamResultViewDto[];
}
