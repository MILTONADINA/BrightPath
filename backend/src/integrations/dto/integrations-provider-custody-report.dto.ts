import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Feature 73 (FR-016..FR-021) response shapes for POST /integrations/credentials
 * and POST /integrations/test/:type. Statuses never include a production
 * ENABLED claim while the release authority is not enforced (FR-021).
 */
const PROVIDER_STATUSES = [
  'CANDIDATE',
  'SANDBOX',
  'LIVE_PENDING_RELEASE',
  'ENABLED',
  'DISABLED',
  'NEEDS_REVALIDATION',
] as const;

export class IntegrationsDependentOperationVerdictDto {
  @ApiProperty() catalogue_operation_id!: string;
  @ApiProperty() admitted!: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'Denial reason' })
  reason!: string | null;
}

export class IntegrationsProviderCustodyReportDto {
  @ApiProperty() provider!: string;
  @ApiProperty({ enum: PROVIDER_STATUSES }) provider_status!: string;
  @ApiProperty() revalidation_required!: boolean;
  @ApiProperty({ type: [String] }) binding_changed!: string[];
  @ApiProperty() decisions_invalidated!: number;
  @ApiProperty({ type: [IntegrationsDependentOperationVerdictDto] })
  operations!: IntegrationsDependentOperationVerdictDto[];
}

export class IntegrationsSaveCredentialsResultDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiPropertyOptional({
    type: IntegrationsProviderCustodyReportDto,
    nullable: true,
    description: 'Present for decision-gated providers only',
  })
  provider_custody?: IntegrationsProviderCustodyReportDto | null;
}

export class IntegrationsConnectionTestResultDto {
  @ApiProperty() success!: boolean;
  @ApiPropertyOptional({ type: String, nullable: true })
  message?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  error?: string | null;
  @ApiPropertyOptional({
    type: String,
    enum: ['SANDBOX', 'LIVE_PENDING_RELEASE'],
    nullable: true,
    description: 'A test pass is never production ENABLED (FR-021)',
  })
  provider_status?: string | null;
}
