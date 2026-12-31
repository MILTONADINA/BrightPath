import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { queryInt } from '../common/dto/query-int.transform';

const operations = [
  'COLLECTION',
  'REFUND',
  'PAYOUT',
  'MANDATE',
  'TOKENIZE',
  'PROMPT',
];
export class ProviderDraftDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ enum: operations }) @IsIn(operations) operation!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(100) provider!: string;
  @ApiProperty()
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  product_version!: string;
  @ApiProperty() @Matches(/^[A-Z]{2}$/) country!: string;
  @ApiProperty() @Matches(/^[A-Z]{3}$/) currency!: string;
  @ApiProperty({ enum: ['sandbox', 'live'] })
  @IsIn(['sandbox', 'live'])
  environment!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) evidence!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) reason!: string;
  @ApiProperty() @IsBoolean() allowed!: boolean;
  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  @Matches(/Z$/)
  valid_from!: string;
  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  @Matches(/Z$/)
  valid_until!: string;
}
export class ProviderPublishDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() draft_id!: string;
}
export class ProviderQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => queryInt(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
  @ApiPropertyOptional() @IsOptional() @IsUUID() after?: string;
}
export class ProviderReceiptDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
}
export class ProviderItemDto extends OmitType(ProviderDraftDto, ['intent_id']) {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty() drafted_by_me!: boolean;
}
export class ProviderPageDto {
  @ApiProperty({ type: [ProviderItemDto] }) items!: ProviderItemDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty() can_draft!: boolean;
  @ApiProperty() can_publish!: boolean;
}
