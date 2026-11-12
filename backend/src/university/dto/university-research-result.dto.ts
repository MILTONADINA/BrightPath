import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/** One source-bound reason for a research result (FR-016). */
export class ResultReasonDto {
  @ApiProperty({ description: 'Reason stated by the board', maxLength: 1000 })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  text!: string;

  @ApiProperty({
    description: 'Source the reason cites (document, minute or rule reference)',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  source_ref!: string;
}

/** Body for POST /university/research/:id/results (FR-016 / US-77.9). */
export class IssueResearchResultDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Outcome the graduate board issues for the project',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  outcome_label!: string;

  @ApiProperty({
    type: [ResultReasonDto],
    description: 'Reasons, each with its source reference (at least one)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ResultReasonDto)
  reasons!: ResultReasonDto[];
}
