import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsUUID,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { OffsetPaginationQueryDto } from '../../../common/dto/pagination.dto';
import {
  LIST_CURSOR_ID_DTO_PATTERN,
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_QUERY_DESCRIPTION,
} from '../../../common/bound-list-cursor.helper';

export class RoleGrantListQueryDto extends OmitType(OffsetPaginationQueryDto, [
  'page',
] as const) {
  @ApiPropertyOptional({
    description: LIST_CURSOR_QUERY_DESCRIPTION,
    maxLength: LIST_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
  cursor?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Restrict to this authorized school',
  })
  @IsOptional()
  @IsUUID()
  schoolId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  principalId?: string;

  @ApiPropertyOptional({
    enum: ['active', 'revoked', 'all'],
    default: 'active',
    description:
      'Active means currently effective, ACTIVE status and no revocation fact.',
  })
  @IsOptional()
  @IsIn(['active', 'revoked', 'all'])
  status?: 'active' | 'revoked' | 'all' = 'active';
}

export class GrantPrincipalDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, nullable: true }) display_name!: string | null;
}

export class RoleGrantListItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) principal_id!: string;
  @ApiProperty({ type: String, nullable: true }) principal_display_name!:
    string | null;
  @ApiProperty() role!: string;
  @ApiProperty({ format: 'uuid' }) school_id!: string;
  @ApiProperty({ type: [String] }) operations!: string[];
  @ApiProperty({ format: 'date-time' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: string | null;
  @ApiProperty({ type: GrantPrincipalDto }) granted_by!: GrantPrincipalDto;
  @ApiProperty({ format: 'date-time' }) granted_at!: string;
  @ApiProperty({ enum: ['ACTIVE', 'REVOKED', 'INACTIVE'] }) state!:
    'ACTIVE' | 'REVOKED' | 'INACTIVE';
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: string | null;
  @ApiProperty({ type: String, nullable: true }) revocation_reason!:
    string | null;
}

export class RoleGrantListMetaDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
}

export class RoleGrantListResponseDto {
  @ApiProperty({ type: [RoleGrantListItemDto] }) data!: RoleGrantListItemDto[];
  @ApiProperty({ type: RoleGrantListMetaDto }) meta!: RoleGrantListMetaDto;
}
