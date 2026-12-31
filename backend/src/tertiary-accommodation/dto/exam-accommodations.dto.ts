import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsString,
  Matches,
  MaxLength,
  IsArray,
  ArrayNotEmpty,
  ArrayUnique,
  IsIn,
  IsOptional,
} from 'class-validator';
import {
  ACCOMMODATION_ADJUSTMENTS,
  type AccommodationAdjustment,
} from '../../university/university-exam-accommodation.helper';

export class ExamPickerQuery {
  @ApiPropertyOptional() @IsOptional() @IsUUID() after?: string;
}
export class ExamArrangementDraft {
  @ApiProperty() @IsUUID() intent_id!: string;
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}
export class ExamArrangementApproval {
  @ApiProperty() @IsUUID() request_id!: string;
  @ApiProperty({ isArray: true, enum: ACCOMMODATION_ADJUSTMENTS })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(ACCOMMODATION_ADJUSTMENTS, { each: true })
  operational_adjustments!: AccommodationAdjustment[];
}
export class ExamArrangementChoice {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() canDraft!: boolean;
  @ApiProperty() canApprove!: boolean;
}
export class ExamArrangementChoicePage {
  @ApiProperty({ type: [ExamArrangementChoice] })
  data!: ExamArrangementChoice[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
export class ExamArrangementDetail {
  @ApiPropertyOptional() request_id?: string;
  @ApiPropertyOptional() reason?: string;
  @ApiProperty() own!: boolean;
  @ApiProperty() approved!: boolean;
}
export class ExamArrangementReceipt {
  @ApiProperty() id!: string;
}
