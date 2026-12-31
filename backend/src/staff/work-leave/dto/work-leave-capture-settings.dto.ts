import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsISO8601, IsOptional } from 'class-validator';

/**
 * J172. There is no impact-assessment or accessible-alternative field: the
 * channels that need them cannot be switched on (LB-08).
 */
export class ChangeCaptureSettingDto {
  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'updated_at the caller read; absent when the channel was never set. Checked only when switching on.',
  })
  @IsOptional()
  @IsISO8601()
  expected_updated_at?: string | null;
}

export class CaptureSettingDto {
  @ApiProperty() channel!: string;
  @ApiProperty() enabled!: boolean;
  @ApiProperty({ description: 'False when this build cannot switch it on.' })
  changeable!: boolean;
  @ApiProperty({ nullable: true, type: String }) requires!: string | null;
  @ApiProperty({ nullable: true, type: String }) updated_at!: string | null;
}

export class CaptureSettingsDto {
  @ApiProperty() organization_id!: string;
  @ApiProperty({ type: [CaptureSettingDto] }) channels!: CaptureSettingDto[];
}
