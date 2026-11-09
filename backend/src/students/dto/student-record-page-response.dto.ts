import { ApiProperty } from '@nestjs/swagger';
import {
  StudentAchievementResponseDto,
  StudentCertificateResponseDto,
} from './student-records-response.dto';

/** Completeness signal of a bounded student record page (INV-TRUTH-004). */
export class StudentRecordPageMetaDto {
  @ApiProperty({
    type: 'integer',
    description: 'Size of the whole matching set',
  })
  total!: number;

  @ApiProperty({ type: 'integer' })
  limit!: number;

  @ApiProperty({ type: 'boolean' })
  hasMore!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

export class StudentCertificatePageDto {
  @ApiProperty({ type: StudentCertificateResponseDto, isArray: true })
  data!: StudentCertificateResponseDto[];

  @ApiProperty({ type: StudentRecordPageMetaDto })
  meta!: StudentRecordPageMetaDto;
}

export class StudentAchievementPageDto {
  @ApiProperty({ type: StudentAchievementResponseDto, isArray: true })
  data!: StudentAchievementResponseDto[];

  @ApiProperty({ type: StudentRecordPageMetaDto })
  meta!: StudentRecordPageMetaDto;
}

/** One grade row of the transcript history (the grade + subject/term columns). */
export class StudentTranscriptPageDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
  })
  data!: Record<string, unknown>[];

  @ApiProperty({ type: StudentRecordPageMetaDto })
  meta!: StudentRecordPageMetaDto;
}
