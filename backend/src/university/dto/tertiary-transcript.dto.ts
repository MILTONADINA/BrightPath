import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class IssueTranscriptCopyDto {
  @ApiProperty({ description: 'Client intent id', maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;
}

export class TranscriptLineDto {
  course_code!: string;
  course_name!: string;
  period_key!: string;
  period_start!: string;
  period_end!: string;
  @ApiProperty({ type: String, nullable: true })
  mark!: string | null;
  passed!: boolean;
}

export class TranscriptContentDto {
  student_id!: string;
  admission_number!: string;
  learner_name!: string;
  @ApiProperty({ type: [TranscriptLineDto] })
  lines!: TranscriptLineDto[];
}

export class TranscriptCopyDto {
  id!: string;
  tenant_id!: string;
  organization_id!: string;
  student_id!: string;
  copy_number!: number;
  @ApiProperty({ type: TranscriptContentDto })
  content!: TranscriptContentDto;
  content_sha256!: string;
  issued_by!: string;
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}
