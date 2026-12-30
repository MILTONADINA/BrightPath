import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  ICT_REFERENCE_KINDS_V1,
  IsIctOpaqueReference,
  IsIctReferenceKind,
  IsIctReferenceLabel,
} from './ict-reference.validator';

/**
 * OPEN (recorded in notes.md): the spec requires a closed service status
 * vocabulary defined once in the backend but names no members. These three
 * describe the dependency only; none of them activates anything.
 */
export const ICT_SERVICE_STATUSES = ['planned', 'in_use', 'retired'] as const;
export type IctServiceStatus = (typeof ICT_SERVICE_STATUSES)[number];

/**
 * The separate authorities a service dependency relies on, named by the spec
 * Assumptions and Data Ownership rows. Listing one records the dependency; it
 * never grants that authority.
 */
export const ICT_SEPARATE_AUTHORITIES = [
  'BP-INT-PROVIDER-001',
  'BP-RELEASE-ACTIVATION-001',
  'BP-IDENTITY-RECOVERY-001',
  'BP-ICT-INTEGRATION-ADMIN-001',
] as const;
export type IctSeparateAuthority = (typeof ICT_SEPARATE_AUTHORITIES)[number];

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** O-20-2 typed reference. The v1 kind vocabulary is empty (deny-by-default). */
export class IctServiceApprovedReferenceDto {
  @ApiProperty({
    enum: ICT_REFERENCE_KINDS_V1,
    description: 'Kind from the versioned reference vocabulary',
  })
  @IsString()
  @IsIctReferenceKind()
  @MaxLength(64)
  kind!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 128,
    pattern: '^[A-Za-z0-9._:-]{1,128}$',
  })
  @IsString()
  @IsIctOpaqueReference()
  @MaxLength(128)
  identifier!: string;

  @ApiPropertyOptional({ type: String, maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @IsIctReferenceLabel()
  @MaxLength(120)
  label?: string | null;
}

class IctServiceRecordFieldsDto {
  @ApiPropertyOptional({ type: IctServiceApprovedReferenceDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => IctServiceApprovedReferenceDto)
  approved_reference?: IctServiceApprovedReferenceDto | null;

  @ApiPropertyOptional({
    type: String,
    maxLength: 128,
    nullable: true,
    description:
      'Opaque reference to the current provider account; never a credential',
  })
  @IsOptional()
  @IsIctOpaqueReference()
  provider_account_ref?: string | null;

  @ApiPropertyOptional({
    type: String,
    maxLength: 128,
    nullable: true,
    description: 'Opaque reference to the current environment',
  })
  @IsOptional()
  @IsIctOpaqueReference()
  environment?: string | null;
}

export class IctServiceCreateDto extends IctServiceRecordFieldsDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'ADR-006 leaf school; must be granted to the caller',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 120 })
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  @IsIctReferenceLabel({ message: 'name must not carry a credential or URL' })
  name!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Profile that owns the dependency (same tenant and school)',
  })
  @IsUUID()
  owner_id!: string;

  @ApiProperty({ enum: ICT_SERVICE_STATUSES })
  @IsIn(ICT_SERVICE_STATUSES)
  status!: IctServiceStatus;

  @ApiProperty({ enum: ICT_SEPARATE_AUTHORITIES, isArray: true, minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ICT_SEPARATE_AUTHORITIES.length)
  @ArrayUnique()
  @IsIn(ICT_SEPARATE_AUTHORITIES, { each: true })
  separate_authority_dependencies!: IctSeparateAuthority[];
}

export class IctServiceUpdateDto extends IctServiceRecordFieldsDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version the caller last read (compare-and-set)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiPropertyOptional({ minLength: 1, maxLength: 120 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  @IsIctReferenceLabel({ message: 'name must not carry a credential or URL' })
  name?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  owner_id?: string;

  @ApiPropertyOptional({ enum: ICT_SERVICE_STATUSES })
  @IsOptional()
  @IsIn(ICT_SERVICE_STATUSES)
  status?: IctServiceStatus;

  @ApiPropertyOptional({
    enum: ICT_SEPARATE_AUTHORITIES,
    isArray: true,
    minItems: 1,
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ICT_SEPARATE_AUTHORITIES.length)
  @ArrayUnique()
  @IsIn(ICT_SEPARATE_AUTHORITIES, { each: true })
  separate_authority_dependencies?: IctSeparateAuthority[];
}

export class IctServiceListQueryDto {
  @ApiPropertyOptional({ description: 'Opaque cursor from meta.nextCursor' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class IctServiceRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'uuid' }) owner_id!: string;
  @ApiProperty({ enum: ICT_SERVICE_STATUSES }) status!: IctServiceStatus;
  @ApiProperty({ type: IctServiceApprovedReferenceDto, nullable: true })
  approved_reference!: IctServiceApprovedReferenceDto | null;
  @ApiProperty({ type: String, nullable: true }) provider_account_ref!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) environment!: string | null;
  @ApiProperty({ enum: ICT_SEPARATE_AUTHORITIES, isArray: true })
  separate_authority_dependencies!: IctSeparateAuthority[];
  @ApiProperty({
    enum: [false],
    description: 'A service record never grants provider activation',
  })
  grants_provider_activation!: false;
  @ApiProperty({
    enum: [false],
    description: 'A service record never grants secret access',
  })
  grants_secret_access!: false;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

export class IctServicePageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class IctServicePageDto {
  @ApiProperty({ type: IctServiceRecordResponseDto, isArray: true })
  data!: IctServiceRecordResponseDto[];
  @ApiProperty({ type: IctServicePageMetaDto }) meta!: IctServicePageMetaDto;
}
