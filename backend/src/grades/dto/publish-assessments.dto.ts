import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator';

/** Publish (verify) every grade belonging to the listed assessments. */
export class PublishAssessmentsDto {
  @ApiProperty({
    description: 'Assessment IDs whose grades should be published (max 100)',
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  assessmentIds!: string[];
}
