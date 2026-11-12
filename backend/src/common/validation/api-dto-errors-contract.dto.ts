import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { queryInt } from '../dto/query-int.transform';
import {
  API_DTO_ERRORS_COLLECTION_MAX,
  API_DTO_ERRORS_DEFAULT_PAGE_SIZE,
} from './api-dto-errors.constants';
import type { ApiDtoErrorsPolicyViolation } from '../graph-api-dto-errors-policy-helper';

export const API_DTO_ERRORS_VIOLATIONS: readonly ApiDtoErrorsPolicyViolation[] =
  [
    'REQUEST_DTO_MISSING',
    'RESPONSE_SCHEMA_MISSING',
    'AUTHORITY_DENYLIST_MISSING',
    'AUTHORITY_DENYLIST_STALE',
    'RESPONSE_NOT_PROJECTED',
  ];

/** Keyset cursor of the report: the last operation id of the previous page. */
const OPERATION_ID_PATTERN = /^[A-Za-z0-9_$.]+$/;

export class ApiDtoErrorsContractQueryDto {
  @ApiPropertyOptional({
    type: 'integer',
    default: API_DTO_ERRORS_DEFAULT_PAGE_SIZE,
    minimum: 1,
    maximum: API_DTO_ERRORS_COLLECTION_MAX,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(API_DTO_ERRORS_COLLECTION_MAX)
  @Transform(({ value }) => queryInt(value))
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor: next_cursor of the previous page',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Matches(OPERATION_ID_PATTERN)
  after?: string;

  @ApiPropertyOptional({
    description: 'Only operations carrying this violation',
    enum: API_DTO_ERRORS_VIOLATIONS,
  })
  @IsOptional()
  @IsIn(API_DTO_ERRORS_VIOLATIONS)
  violation?: ApiDtoErrorsPolicyViolation;
}

export class ApiDtoErrorsContractRowDto {
  @ApiProperty({ description: 'Controller.handler, stable across restarts' })
  operation_id!: string;

  @ApiProperty() http_method!: string;

  @ApiProperty({ description: 'Route path without the global prefix' })
  path!: string;

  @ApiProperty({ description: 'D2 verdict: admissible to a release profile' })
  admissible!: boolean;

  @ApiProperty({ enum: API_DTO_ERRORS_VIOLATIONS, isArray: true })
  violations!: ApiDtoErrorsPolicyViolation[];

  @ApiProperty({ description: 'Body is projected onto its response DTO' })
  projects_response!: boolean;
}

export class ApiDtoErrorsContractReportDto {
  @ApiProperty({
    type: () => [ApiDtoErrorsContractRowDto],
    maxItems: API_DTO_ERRORS_COLLECTION_MAX,
  })
  items!: ApiDtoErrorsContractRowDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ description: 'Operations inspected (whole set, counted)' })
  total_operations!: number;

  @ApiProperty({ description: 'Operations with at least one violation' })
  inadmissible_operations!: number;

  @ApiProperty({ description: 'Authority-field denylist version in force' })
  denylist_version!: number;
}
