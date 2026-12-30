import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the platform-operator diagnostics routes
 * (INV-CONTRACT-023), mirroring ProviderDataExchangeDiagnosticsService; the
 * controller's `*.response-shape.spec.ts` proves the property sets match.
 */

/** `ProviderDataExchangeDiagnosticsService.evaluateAdmission` (read-only verdict). */
export class DiagnosticsAdmissionView {
  @ApiProperty({ type: String }) environment!: string;
  @ApiProperty({ type: String }) provider!: string;
  @ApiProperty({ type: Boolean }) enabled!: boolean;
  @ApiProperty({ type: Boolean }) kill_switch!: boolean;
  @ApiProperty({
    type: Number,
    description: 'Sampling rate 0..1 (numeric(4,3) sent as a number)',
  })
  sampling!: number;
  @ApiProperty({ type: String, nullable: true }) region!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  retention_days!: number | null;
  @ApiProperty({ type: [String] }) field_allowlist!: string[];
  @ApiProperty({ type: Boolean }) admitted!: boolean;
  @ApiProperty({
    type: [String],
    description: 'Admission items not yet evidenced',
  })
  missing!: string[];
  @ApiProperty({ type: [String] }) blockers!: string[];
}

/** `ProviderDataExchangeDiagnosticsService.engageKillSwitch`. */
export class DiagnosticsKillSwitchView {
  @ApiProperty({ type: String }) environment!: string;
  @ApiProperty({ type: Boolean, enum: [true] }) kill_switch!: true;
}
