import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export const TIMETABLE_OFFERING_OPTIONS_MAX = 100;

export class TimetableOfferingOptionsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_section_id!: string;
}

export class TimetableOfferingOptionView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() label!: string;
}

export class TimetableOfferingOptionsView {
  @ApiProperty({
    type: [TimetableOfferingOptionView],
    maxItems: TIMETABLE_OFFERING_OPTIONS_MAX,
  })
  items!: TimetableOfferingOptionView[];
}
