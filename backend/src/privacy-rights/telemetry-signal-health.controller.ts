import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { privacyGrants } from '../common/capabilities/privacy-rights.capabilities';
import { TelemetrySignalHealthService } from './telemetry-signal-health.service';

export class PrivacyTelemetrySignalHealthStateDto {
  @ApiProperty({ enum: ['REPORTING', 'MISSING'] })
  state!: 'REPORTING' | 'MISSING';

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastSeenAt!: Date | null;

  @ApiProperty({ type: String, nullable: true, required: false })
  owner?: string | null;

  @ApiProperty({ type: String, nullable: true, required: false })
  runbook?: string | null;
}

export class PrivacyTelemetrySignalSloDto {
  @ApiProperty({ enum: ['MET', 'BREACHED', 'UNKNOWN'] })
  state!: 'MET' | 'BREACHED' | 'UNKNOWN';

  @ApiProperty({ type: Number, required: false, minimum: 0, maximum: 1 })
  ratio?: number;

  @ApiProperty({
    enum: ['NO_MEASUREMENTS', 'SIGNAL_MISSING', 'NO_TARGET'],
    required: false,
  })
  reason?: 'NO_MEASUREMENTS' | 'SIGNAL_MISSING' | 'NO_TARGET';
}

export class PrivacyTelemetrySignalHealthDto {
  @ApiProperty({ example: 'backend_request' })
  signal!: string;

  @ApiProperty()
  journey!: string;

  @ApiProperty({ enum: ['READY', 'INCOMPLETE'] })
  inventory!: 'READY' | 'INCOMPLETE';

  @ApiProperty({ type: [String] })
  missingFields!: string[];

  @ApiProperty({ type: PrivacyTelemetrySignalHealthStateDto })
  health!: PrivacyTelemetrySignalHealthStateDto;

  @ApiProperty({ type: PrivacyTelemetrySignalSloDto })
  slo!: PrivacyTelemetrySignalSloDto;
}

/**
 * Feature 83 FR-003 / US-83.1: operator-only, read-only view of signal
 * health. Telemetry CONTROL stays the release manifest plus environment keys
 * (no HTTP route changes it). Bounded by the inventory size; no input, so no
 * request DTO; no tenant data is read.
 */
@ApiTags('privacy')
@ApiBearerAuth()
@Controller('privacy/telemetry/signals')
@UseGuards(SupabaseGuard, RolesGuard)
export class TelemetrySignalHealthController {
  constructor(private readonly health: TelemetrySignalHealthService) {}

  @Get('health')
  // Deny by default: telemetry.signal_health.read has no granted role.
  @Roles(...privacyGrants('telemetry.signal_health.read'))
  @ApiOperation({
    summary: 'Missing-signal and SLO state per inventoried signal',
  })
  @ApiOkResponse({ type: [PrivacyTelemetrySignalHealthDto] })
  @ApiForbiddenResponse({ description: 'No granted role (deny by default)' })
  getHealth(): PrivacyTelemetrySignalHealthDto[] {
    return this.health.snapshot(new Date()).map((v) => ({
      signal: v.signal,
      journey: v.journey,
      inventory: v.inventory,
      missingFields: [...v.missingFields],
      health: { ...v.health },
      slo: { ...v.slo },
    }));
  }
}
