import { IsIn, IsString, Matches, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  FILE_SCAN_OUTCOMES,
  FileScanOutcome,
} from '../lifecycle/file-scanner.adapter';
import { FILE_OBJECT_STATES } from '../lifecycle/file-object-state';

/** FR-012 machine body (service-role only; excluded from client SDKs). */
export class DurableProcessScanResultDto {
  @ApiProperty({ description: 'Content-policy version the scanner applied' })
  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9._-]+$/, { message: 'invalid policy_version' })
  policy_version!: string;

  @ApiProperty({ enum: [...FILE_SCAN_OUTCOMES] })
  @IsIn(FILE_SCAN_OUTCOMES as unknown as string[])
  outcome!: FileScanOutcome;

  @ApiProperty({
    description: 'Scanner evidence reference (unique per result)',
  })
  @IsString()
  @MaxLength(200)
  @Matches(/^[A-Za-z0-9:._\-/]+$/, { message: 'invalid evidence_ref' })
  evidence_ref!: string;
}

export class DurableProcessScanResultResponseDto {
  @ApiProperty({ format: 'uuid' })
  file_id!: string;

  @ApiProperty({ enum: [...FILE_OBJECT_STATES] })
  state!: string;

  @ApiProperty({ description: 'True when this result moved the object' })
  transitioned!: boolean;

  @ApiPropertyOptional({
    description: 'Why the object did not move',
    nullable: true,
    type: String,
  })
  reason!: string | null;
}
