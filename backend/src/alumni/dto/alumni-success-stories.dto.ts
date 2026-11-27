import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Story fields that a subject authority can approve for disclosure (no media in release 1). */
export const ALUMNI_STORY_FIELDS = [
  'NAME',
  'GRADUATION_YEAR',
  'PROGRAMME',
  'HEADLINE',
  'BODY',
] as const;
export type AlumniStoryField = (typeof ALUMNI_STORY_FIELDS)[number];
export const ALUMNI_STORY_AUDIENCES = [
  'SCHOOL_STAFF',
  'SCHOOL_COMMUNITY',
  'PUBLIC',
] as const;

export class AlumniStoryDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subject_alumni_id!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  headline!: string;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @MinLength(3)
  @MaxLength(4000)
  body!: string;
}

export class AlumniStoryClaimDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Opaque reference to the verification evidence',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  evidence_ref!: string;
}

export class AlumniStorySubjectAuthorityDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['SUBJECT_CONSENT', 'LAWFUL_BASIS'] })
  @IsIn(['SUBJECT_CONSENT', 'LAWFUL_BASIS'])
  basis!: 'SUBJECT_CONSENT' | 'LAWFUL_BASIS';

  @ApiProperty({
    maxLength: 200,
    description: 'Consent or legal-basis receipt reference',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  receipt_ref!: string;

  @ApiProperty({ enum: ALUMNI_STORY_FIELDS, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ALUMNI_STORY_FIELDS.length)
  @ArrayUnique()
  @IsIn(ALUMNI_STORY_FIELDS, { each: true })
  approved_fields!: AlumniStoryField[];
}

export class AlumniStoryPublishDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ALUMNI_STORY_AUDIENCES })
  @IsIn(ALUMNI_STORY_AUDIENCES)
  audience!: (typeof ALUMNI_STORY_AUDIENCES)[number];

  @ApiProperty({ enum: ALUMNI_STORY_FIELDS, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ALUMNI_STORY_FIELDS.length)
  @ArrayUnique()
  @IsIn(ALUMNI_STORY_FIELDS, { each: true })
  fields!: AlumniStoryField[];

  @ApiProperty({ description: 'Mandatory expiry' })
  @IsDateString()
  expires_at!: string;
}

export class AlumniStoryWithdrawDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['WITHDRAWN', 'CORRECTED'] })
  @IsIn(['WITHDRAWN', 'CORRECTED'])
  kind!: 'WITHDRAWN' | 'CORRECTED';
}
