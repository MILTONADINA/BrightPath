import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

export class MeasurementWindowDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class RecordMeasurementDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() runId!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() intentId!: string;
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class MeasurementChoiceDto {
  @ApiProperty() runId!: string;
  @ApiProperty() journey!: string;
  @ApiProperty() device!: string;
  @ApiProperty() network!: string;
  @ApiProperty() artifactHash!: string;
}

export class MeasurementPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [MeasurementChoiceDto] }) items!: MeasurementChoiceDto[];
  @ApiProperty({ type: String, nullable: true }) nextAfter!: string | null;
}

export class LmsEvidenceReceiptDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ nullable: true, type: String }) supersedesId!: string | null;
}
