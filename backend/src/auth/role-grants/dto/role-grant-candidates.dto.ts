import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { OffsetPaginationQueryDto } from '../../../common/dto/pagination.dto';
import { GrantPrincipalDto } from './role-grant-list.dto';

export class RoleGrantCandidatesQueryDto extends OffsetPaginationQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Exact school whose grant authority is checked',
  })
  @IsUUID()
  schoolId!: string;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Literal display-name search',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

/** Recipient discovery retains its existing contract; it is not a grant list. */
export class RoleGrantCandidatesMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
}

export class RoleGrantCandidatesResponseDto {
  @ApiProperty({ type: [GrantPrincipalDto] }) data!: GrantPrincipalDto[];
  @ApiProperty({ type: RoleGrantCandidatesMetaDto })
  meta!: RoleGrantCandidatesMetaDto;
}
