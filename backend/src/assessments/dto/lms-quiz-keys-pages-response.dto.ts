import { ApiProperty } from '@nestjs/swagger';
import {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyQuizSummaryDto,
} from './lms-quiz-journey.dto';

/**
 * Gate [56] / INV-CONTRACT-023 response DTOs of the quiz key and staff-journey
 * list routes. Each class mirrors one mapper field for field; none of
 * them is a request DTO.
 */

/** PUT /lms/quizzes/:id/keys/:questionId: acknowledgement only, never the key. */
export class LmsQuizKeyWriteAckDto {
  @ApiProperty({ type: String, format: 'uuid' })
  question_id!: string;

  @ApiProperty({ type: 'integer' })
  version_no!: number;

  @ApiProperty({ type: Boolean })
  written!: boolean;
}

/** GET /lms/quizzes/:id/keys/:questionId: the key read for an audited purpose. */
export class LmsQuizKeyReadViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  question_id!: string;

  @ApiProperty({ type: 'integer' })
  version_no!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Protected answer-key JSON',
  })
  key_payload!: Record<string, unknown>;

  @ApiProperty({ type: String, nullable: true })
  rubric_ref!: string | null;

  @ApiProperty({ type: String, description: 'The stated, audited purpose' })
  purpose!: string;
}

/** GET /lms/quizzes: keyset page of published quizzes. */
export class LmsQuizJourneyQuizPageDto {
  @ApiProperty({ type: [LmsQuizJourneyQuizSummaryDto], maxItems: 100 })
  items!: LmsQuizJourneyQuizSummaryDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

/** GET /lms/quizzes/:id/attempts: keyset page of attempt state and timing. */
export class LmsQuizJourneyAttemptPageDto {
  @ApiProperty({ type: [LmsQuizJourneyAttemptDto], maxItems: 100 })
  items!: LmsQuizJourneyAttemptDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
