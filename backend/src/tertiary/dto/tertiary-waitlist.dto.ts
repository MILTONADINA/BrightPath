import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { TertiaryIntentDto } from './tertiary-base.dto';

export class TertiaryJoinWaitlistDto extends TertiaryIntentDto {
  @ApiProperty({ format: 'uuid', description: 'A WAITLISTED admission case' })
  @IsUUID()
  case_id!: string;
}

export class TertiaryReleasePlaceDto extends TertiaryIntentDto {
  @ApiProperty({
    maxLength: 128,
    description: 'Identifier of the one released place',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  release_ref!: string;
}

export class TertiaryWaitlistResponseDto extends TertiaryIntentDto {
  @ApiProperty({ enum: ['ACCEPT', 'DECLINE'] })
  @IsIn(['ACCEPT', 'DECLINE'])
  response!: 'ACCEPT' | 'DECLINE';

  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  applicant_ref!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
