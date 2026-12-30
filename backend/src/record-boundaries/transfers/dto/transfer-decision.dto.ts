import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/** Body for POST /transfers/:id/source-decision (FR-035). */
export class RecordBoundariesTransferSourceDecisionDto {
  @ApiProperty({ enum: ['approve', 'refuse'] })
  @IsIn(['approve', 'refuse'])
  decision!: 'approve' | 'refuse';

  @ApiPropertyOptional({
    description:
      'Reason kept at the source school only; it never crosses to the destination',
    maxLength: 500,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiProperty({
    description:
      'Client intent id; a retry with the same intent returns the same decision',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** Body for POST /transfers/:id/destination-decision (FR-035). */
export class RecordBoundariesTransferDestinationDecisionDto {
  @ApiProperty({ enum: ['accept', 'refuse'] })
  @IsIn(['accept', 'refuse'])
  decision!: 'accept' | 'refuse';

  @ApiPropertyOptional({
    description: 'Reason kept at the destination school',
    maxLength: 500,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiProperty({
    description:
      'Client intent id; a retry with the same intent returns the same decision',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
