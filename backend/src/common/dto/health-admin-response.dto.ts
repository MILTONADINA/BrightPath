import { ApiProperty } from '@nestjs/swagger';

/** Feature 53 FR-001 / FR-006: tenant-admin diagnostic health bodies. */
export class ApiDtoErrorsRlsTableCheckDto {
  @ApiProperty()
  table!: string;

  @ApiProperty()
  rlsEnabled!: boolean;

  @ApiProperty()
  policyPresent!: boolean;

  @ApiProperty()
  passed!: boolean;
}

export class ApiDtoErrorsRlsCheckResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0 })
  passed!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  failed!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  total!: number;

  @ApiProperty({ type: () => [ApiDtoErrorsRlsTableCheckDto] })
  checks!: ApiDtoErrorsRlsTableCheckDto[];
}

export class ApiDtoErrorsDataIntegrityResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0 })
  orphanedStudents!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  invalidInvoices!: number;
}

export class ApiDtoErrorsQueryPerformanceResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0 })
  slowQueries!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  totalChecked!: number;
}

export class ApiDtoErrorsSecurityCheckItemDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  passed!: boolean;

  @ApiProperty({ type: () => [ApiDtoErrorsRlsTableCheckDto], required: false })
  tables?: ApiDtoErrorsRlsTableCheckDto[];
}

export class ApiDtoErrorsSecurityCheckResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0 })
  passed!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  total!: number;

  @ApiProperty({ type: () => [ApiDtoErrorsSecurityCheckItemDto] })
  checks!: ApiDtoErrorsSecurityCheckItemDto[];
}

export class ApiDtoErrorsIntegrationStatusDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  configured!: boolean;

  @ApiProperty()
  sandbox!: boolean;
}

export class ApiDtoErrorsIntegrationsResponseDto {
  @ApiProperty({ type: () => [ApiDtoErrorsIntegrationStatusDto] })
  integrations!: ApiDtoErrorsIntegrationStatusDto[];

  @ApiProperty({ type: 'integer', minimum: 0 })
  sandboxCount!: number;
}
