import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Body for POST /university/research/:id/publications. */
export class CreatePublicationDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Identifier kind: a DOI, or a citation string',
    enum: ['doi', 'citation'],
  })
  @IsIn(['doi', 'citation'])
  identifier_kind!: 'doi' | 'citation';

  @ApiProperty({
    description:
      'DOI (10.NNNN/suffix) or citation text, as the author gives it',
    minLength: 1,
    maxLength: 500,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  identifier_value!: string;

  @ApiProperty({
    description: 'Contributor roles (not names), e.g. "first author"',
    type: [String],
    maxItems: 20,
  })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  contributor_roles!: string[];

  @ApiProperty({ description: 'Venue as the author states it', maxLength: 300 })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  venue!: string;
}
