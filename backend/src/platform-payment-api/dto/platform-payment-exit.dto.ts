import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.toLowerCase() : value;
const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const PLATFORM_EXITS = ['apply', 'return_owed'] as const;

export class PlatformExitParamDto {
  @ApiProperty({ format: 'uuid' })
  @Transform(lower)
  @IsUUID()
  exitId!: string;
}

export class PlatformExitIntentDto {
  @ApiProperty({ format: 'uuid', description: 'One intent, one effect' })
  @IsUUID()
  intent_id!: string;
}

export class DraftPlatformExitDto extends PlatformExitIntentDto {
  @ApiProperty({ enum: PLATFORM_EXITS })
  @IsIn(PLATFORM_EXITS)
  exit!: (typeof PLATFORM_EXITS)[number];

  @ApiPropertyOptional({ format: 'uuid', description: 'Required to apply' })
  @ValidateIf(
    (dto: DraftPlatformExitDto) =>
      dto.exit === 'apply' || dto.invoice_id !== undefined,
  )
  @Transform(lower)
  @IsUUID()
  invoice_id?: string;

  @ApiProperty({ maxLength: 1000 })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}

export class RecordPlatformReturnDto extends PlatformExitIntentDto {
  @ApiProperty({ maxLength: 128, description: "The provider's return id" })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  provider_return_ref!: string;
}

export class PlatformExitResultDto {
  @ApiProperty({ format: 'uuid' }) exit_id!: string;
}

export class PlatformHeldExitDto {
  @ApiProperty({ format: 'uuid' }) exit_id!: string;
  @ApiProperty({ enum: PLATFORM_EXITS })
  exit!: (typeof PLATFORM_EXITS)[number];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  invoice_id!: string | null;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: String, nullable: true })
  provider_return_ref!: string | null;
}

export class PlatformExitInvoiceDto {
  @ApiProperty({ format: 'uuid' }) invoice_id!: string;
  @ApiProperty() invoice_number!: string;
  @ApiProperty({ type: String }) outstanding_minor!: string;
}

export class PlatformHeldFactsDto {
  @ApiProperty({ enum: ['apply', 'return_only'], nullable: true })
  offer!: 'apply' | 'return_only' | null;
  @ApiProperty({ type: PlatformHeldExitDto, nullable: true })
  exit!: PlatformHeldExitDto | null;
  @ApiProperty({ type: [PlatformExitInvoiceDto], maxItems: 20 })
  invoices!: PlatformExitInvoiceDto[];
}
