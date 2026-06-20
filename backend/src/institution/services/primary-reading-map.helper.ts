import { BadRequestException } from '@nestjs/common';

/**
 * Field mapping for the reading-assessment POST.
 *
 * The bound RecordReadingAssessmentDto whitelists
 * {student_id, reading_level, fluency_wpm, accuracy_percent, comprehension_score,
 * assessment_date, notes} under forbidNonWhitelisted. The old service read the
 * legacy camelCase keys (data.level/fluency/accuracy/date) which the whitelist
 * strips, so reading_level was written undefined and `new Date(undefined)`
 * produced an Invalid Date that Prisma rejected (500). This maps the DTO field
 * names onto the reading_levels columns, tolerating the legacy keys for any
 * older caller, and guards against an invalid date.
 */
export interface ReadingAssessmentFields {
  assessmentDate: Date;
  readingLevel: string;
  fluencyWpm: number | null;
  accuracyPercent: number | null;
  comprehensionScore: number | null;
  notes: string | null;
}

function toNum(v: unknown): number | null {
  return v !== undefined && v !== null ? Number(v) : null;
}

export function mapReadingAssessmentFields(
  data: Record<string, unknown>,
): ReadingAssessmentFields {
  const rawDate = (data.assessment_date ?? data.date) as string | undefined;
  const assessmentDate = rawDate ? new Date(rawDate) : new Date();
  if (isNaN(assessmentDate.getTime()))
    throw new BadRequestException('Invalid assessment_date');

  return {
    assessmentDate,
    readingLevel: (data.reading_level ?? data.level) as string,
    fluencyWpm: toNum(data.fluency_wpm ?? data.fluency),
    accuracyPercent: toNum(data.accuracy_percent ?? data.accuracy),
    comprehensionScore: toNum(data.comprehension_score),
    notes: (data.notes as string | undefined) ?? null,
  };
}
