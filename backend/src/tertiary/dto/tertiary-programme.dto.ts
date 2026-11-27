import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { TertiaryIntentDto, TertiaryPageQueryDto } from './tertiary-base.dto';

export class TertiaryPublishOfferingDto extends TertiaryIntentDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  programme_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Audience the offering is published to',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  audience!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  published_from!: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  published_to?: Date;
}

export class TertiaryWithdrawOfferingDto extends TertiaryIntentDto {}

export class TertiaryInquiryQueryDto extends TertiaryPageQueryDto {
  @ApiProperty({ maxLength: 64, description: 'Audience the caller belongs to' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  audience!: string;
}

/** Minimum disclosure: no applicant, case, intent or staff identity. */
export class TertiaryInquiryOfferingView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() programme_ref!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: String, format: 'date-time' }) published_from!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_to!: string | null;
}

export class TertiaryOfferingView extends TertiaryInquiryOfferingView {
  @ApiProperty() audience!: string;
  @ApiProperty({ enum: ['published', 'withdrawn'] }) status!: string;
  @ApiProperty() replayed!: boolean;
}
