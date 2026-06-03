import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateAssessmentStatusDto {
  @ApiProperty({
    description:
      'New status for the assessment (e.g. draft, published, archived)',
  })
  @IsString()
  status!: string;
}
