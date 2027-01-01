import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { AccessProposal } from './access-store';

export class AccessPageQuery {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
  @ApiPropertyOptional({
    enum: ['history', 'students', 'guardians', 'materials', 'policies'],
  })
  @IsOptional()
  @IsIn(['history', 'students', 'guardians', 'materials', 'policies'])
  view?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;
}
export class AccessReceiptDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
}
export class AccessPublishDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intentId!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() draftId!: string;
}
export class AccessDraftDto implements AccessProposal {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intentId!: string;
  @ApiProperty({ enum: ['policy', 'guardian', 'accommodation'] })
  @IsIn(['policy', 'guardian', 'accommodation'])
  target!: AccessProposal['target'];
  @ApiProperty({ enum: ['approved', 'revoked'] })
  @IsIn(['approved', 'revoked'])
  state!: AccessProposal['state'];
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  guardianUserId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  materialId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  policyId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  publicationVersion?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  releaseProfileVersion?: string;
  @ApiPropertyOptional({ enum: ['summary', 'content'] })
  @IsOptional()
  @IsIn(['summary', 'content'])
  projection?: 'summary' | 'content';
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(2000) content!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) reason!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) evidence!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) provenance!: string;
  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  @Matches(/(Z|[+-]\d\d:\d\d)$/)
  from!: string;
  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  @Matches(/(Z|[+-]\d\d:\d\d)$/)
  until!: string;
}
export class AccessItemDto extends AccessReceiptDto {
  @ApiProperty() label!: string;
  @ApiPropertyOptional() version?: number;
  @ApiPropertyOptional() profile?: string;
  @ApiPropertyOptional() target?: string;
  @ApiPropertyOptional() state?: string;
  @ApiPropertyOptional() content?: string;
  @ApiPropertyOptional() reason?: string;
  @ApiPropertyOptional() evidence?: string;
  @ApiPropertyOptional() provenance?: string;
  @ApiPropertyOptional() from?: string;
  @ApiPropertyOptional() until?: string;
  @ApiPropertyOptional() published?: boolean;
  @ApiPropertyOptional() reviewable?: boolean;
  @ApiPropertyOptional() current?: boolean;
  @ApiPropertyOptional() studentId?: string;
  @ApiPropertyOptional() guardianUserId?: string;
  @ApiPropertyOptional() materialId?: string;
  @ApiPropertyOptional() policyId?: string;
  @ApiPropertyOptional() projection?: string;
  @ApiPropertyOptional() publicationVersion?: number;
  @ApiPropertyOptional() releaseProfileVersion?: string;
}
export class AccessPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: () => [AccessItemDto] }) data!: AccessItemDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}
