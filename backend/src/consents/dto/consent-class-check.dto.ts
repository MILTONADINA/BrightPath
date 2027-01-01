import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class ConsentClassPickerQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class ConsentClassCheckDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_section_id!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(100, { each: true })
  purposes!: string[];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ConsentClassDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class ConsentClassPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ConsentClassDto] }) data!: ConsentClassDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
}

export class ConsentPurposeListDto {
  @ApiProperty({ type: [String] }) data!: string[];
}

export class ConsentAnswerDto {
  @ApiProperty() purpose!: string;
  @ApiProperty() consented!: boolean;
}

export class ConsentLearnerAnswersDto {
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty() full_name!: string;
  @ApiProperty() admission_number!: string;
  @ApiProperty({ type: [ConsentAnswerDto] }) answers!: ConsentAnswerDto[];
}

export class ConsentClassCheckPageDto {
  @ApiProperty({ type: [ConsentLearnerAnswersDto] })
  data!: ConsentLearnerAnswersDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
}
