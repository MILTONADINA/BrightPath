import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

const INTENT_ID = /^[A-Za-z0-9._:-]{8,128}$/;

export class AuthCeremoniesLinkIdentityDto {
  @ApiProperty({
    enum: ['oidc'],
    description: 'Profile-approved provider kind',
  })
  @IsIn(['oidc'])
  provider!: string;

  @ApiProperty({
    maxLength: 4096,
    writeOnly: true,
    description: 'Fresh single-use provider proof',
  })
  @IsString()
  @MaxLength(4096)
  proof!: string;

  @ApiProperty({ pattern: INTENT_ID.source })
  @Matches(INTENT_ID)
  intent_id!: string;
}

export class AuthCeremoniesUnlinkIdentityDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  link_id!: string;

  @ApiProperty({ pattern: INTENT_ID.source })
  @Matches(INTENT_ID)
  intent_id!: string;
}

export class AuthCeremoniesRecordMoveDto {
  @ApiProperty({ maxLength: 64 })
  @IsString()
  @MaxLength(64)
  record_type!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  record_id!: string;

  @ApiProperty()
  @IsBoolean()
  settled!: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  settled_reassignment_approved?: boolean;
}

export class AuthCeremoniesSplitIdentityDto {
  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(256, { each: true })
  evidence_refs!: string[];

  @ApiProperty({ type: [AuthCeremoniesRecordMoveDto], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => AuthCeremoniesRecordMoveDto)
  moves!: AuthCeremoniesRecordMoveDto[];

  @ApiProperty({ pattern: INTENT_ID.source })
  @Matches(INTENT_ID)
  intent_id!: string;
}

export class AuthCeremoniesIdentityResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['linked', 'unlinked', 'split_recorded'] })
  status!: 'linked' | 'unlinked' | 'split_recorded';
}
