/**
 * Grade entry - pure helpers (no React hooks)
 */

import type { GradeScaleItem } from "@/lib/api/grades";
import { letterFromScale } from "@/lib/grades/letter-from-scale";

export interface GradeData {
  score: number | null;
  grade: string;
  remarks: string;
}

/**
 * A `grades` row exactly as the BACKEND returns it from
 * GET /assessments/:id/grades (AssessmentsGradesService.findGrades → raw
 * prisma.grades rows).
 *
 * schema.prisma model grades:
 *   marks_obtained Decimal @db.Decimal(6, 2)
 *   letter_grade   String? @db.VarChar(5)
 *
 * There is NO `score` and NO `grade` column. Reading those (as this hook used
 * to) yields undefined for EVERY saved row, so a teacher who entered 40 marks
 * saw an empty sheet the next day and the progress card read 0/40.
 * `@db.Decimal` serialises to JSON as a STRING ("45.00"), hence the Number()
 * in {@link toGradeData} — without it the value flows into
 * computeGradeOnScoreChange / percentage maths as a string.
 */
export interface ExistingGradeRow {
  student_id?: string;
  marks_obtained?: number | string | null;
  letter_grade?: string | null;
  remarks?: string | null;
}

/** The blank cell used for a student with no saved grade. */
export const EMPTY_GRADE_DATA: GradeData = { score: null, grade: "", remarks: "" };

/**
 * Map a backend `grades` row onto the editor's GradeData cell. Returns a blank
 * cell for a missing row, and tolerates the Decimal-as-string wire shape.
 */
export function toGradeData(row: ExistingGradeRow | undefined | null): GradeData {
  if (!row) return { ...EMPTY_GRADE_DATA };
  const raw = row.marks_obtained;
  const parsed =
    raw === null || raw === undefined || raw === "" ? null : Number(raw);
  return {
    score: parsed === null || Number.isNaN(parsed) ? null : parsed,
    grade: row.letter_grade || "",
    remarks: row.remarks || "",
  };
}

export interface StudentInfo {
  id: string;
  name: string;
  admissionNumber: string;
}

/**
 * The assessment fields {@link buildGradesToSave} needs to satisfy the backend
 * CreateGradeDto / EnterGradeInput contract. The marks divisor lives under
 * either `max_marks` (api/grades core type) or `total_marks` (db type) depending
 * on the source query, so both are accepted and coalesced.
 */
export interface GradeAssessmentInfo {
  id?: string;
  subject_id?: string | null;
  class_id?: string | null;
  term_id?: string | null;
  max_marks?: number | null;
  total_marks?: number | null;
}

/**
 * R78: the marks divisor, resolved the SAME way everywhere. The backend column
 * is `max_marks` (assessments.max_marks); `total_marks` only exists on legacy
 * generated db types. Reading `total_marks` alone yields undefined against the
 * real API payload, so a percentage/letter grade silently fell back to a /100
 * divisor — an assessment out of 50 scored every mark at half its true
 * percentage. Always resolve through here.
 */
export function resolveMaxMarks(
  assessment: GradeAssessmentInfo | null | undefined,
): number | undefined {
  return assessment?.max_marks ?? assessment?.total_marks ?? undefined;
}

/**
 * The on-the-wire grade row consumed by useBulkUpsertGrades →
 * bulkUpsertGrades → POST /grades/bulk-upsert. MUST match the backend
 * CreateGradeDto whitelist (marks_obtained / letter_grade + the required
 * subject_id / class_id / term_id / max_marks UUIDs+int). Any extra key
 * (e.g. the legacy `score`/`grade`) is rejected by forbidNonWhitelisted (400),
 * and a missing required field fails @IsUUID/@IsInt (400). tenant_id is
 * injected downstream by useBulkUpsertGrades, so it is intentionally omitted
 * here.
 */
export interface GradeUpsertRow {
  assessment_id: string;
  student_id: string;
  subject_id: string;
  class_id: string;
  term_id: string;
  marks_obtained: number;
  max_marks: number;
  letter_grade?: string;
  remarks?: string;
}

export function buildGradesToSave(
  assessmentId: string | undefined,
  grades: Record<string, GradeData>,
  assessment: GradeAssessmentInfo | undefined
): GradeUpsertRow[] {
  if (!assessmentId || !assessment) return [];

  // The bulk-upsert DTO REQUIRES these UUIDs + the marks divisor; without them
  // every row would 400 at the ValidationPipe. Bail out (rather than emit an
  // invalid payload) so the caller can surface a clear error instead of a
  // server-side 400 / silent offline-queue of a broken shape.
  const subjectId = assessment.subject_id ?? undefined;
  const classId = assessment.class_id ?? undefined;
  const termId = assessment.term_id ?? undefined;
  const maxMarks = assessment.max_marks ?? assessment.total_marks ?? undefined;
  if (!subjectId || !classId || !termId || !maxMarks) return [];

  return Object.entries(grades)
    .filter(
      ([, gradeData]) => gradeData.score !== null && gradeData.score !== undefined
    )
    .map(([studentId, gradeData]) => {
      if (gradeData.score === null || gradeData.score === undefined) {
        throw new Error(`Invalid score for student ${studentId}`);
      }
      const row: GradeUpsertRow = {
        assessment_id: assessmentId,
        student_id: studentId,
        subject_id: subjectId,
        class_id: classId,
        term_id: termId,
        marks_obtained: gradeData.score,
        max_marks: maxMarks,
      };
      if (gradeData.grade) row.letter_grade = gradeData.grade;
      if (gradeData.remarks) row.remarks = gradeData.remarks;
      return row;
    });
}

/**
 * The shape POST /sync/record/grades actually accepts — the backend
 * SyncPushGradeDto (backend/src/sync/dto/sync-push-grade.dto.ts), validated
 * with `forbidNonWhitelisted: true`, so ANY extra key is a 400.
 *
 * Differences from {@link GradeUpsertRow} (the ONLINE /grades/bulk-upsert
 * shape) that make a raw GradeUpsertRow un-syncable:
 *  - `id` is REQUIRED (`@IsUUID() id!: string`) — client-generated record UUID.
 *  - the class FK is named `class_section_id`, NOT `class_id`. The online
 *    bulk-upsert does this same rename server-side
 *    (grades-upsert.service.ts:113 `class_section_id: dto.class_id`).
 */
export interface OfflineGradeSyncRow {
  id: string;
  assessment_id: string;
  student_id: string;
  subject_id: string;
  class_section_id: string;
  term_id: string;
  marks_obtained: number;
  max_marks: number;
  letter_grade?: string;
  remarks?: string;
}

/** RFC-4122 v4 id for the client-generated `SyncPushGradeDto.id`. */
function newRecordId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function toOfflineGradeSyncRow(row: GradeUpsertRow): OfflineGradeSyncRow {
  const { class_id, ...rest } = row;
  return { id: newRecordId(), class_section_id: class_id, ...rest };
}

/** Minimal structural view of useOfflineSync's `queueOperation`. */
export type QueueOperationFn = (operation: {
  type: "create" | "update" | "delete";
  table: string;
  data: unknown;
}) => unknown;

/**
 * Queue a grade batch for offline sync as ONE OPERATION PER RECORD.
 *
 * The whole array used to be queued as a single operation. On reconnect
 * useOfflineSync/helpers.ts::processSingleOperation treats `operation.data` as
 * ONE record and POSTs it to /sync/record/grades, so the array 400'd at the
 * ValidationPipe; after 3 retries the op was marked permanently failed and the
 * teacher's whole batch was discarded — having been told "saved offline".
 */
export async function queueGradesOffline(
  queueOperation: QueueOperationFn,
  rows: GradeUpsertRow[]
): Promise<void> {
  for (const row of rows) {
    await queueOperation({
      type: "create",
      table: "grades",
      data: toOfflineGradeSyncRow(row),
    });
  }
}

/**
 * SG-8 product-funnel payload for a `grade_entry` PostHog event.
 * Kept as a pure helper so the instrumentation contract is unit-testable
 * without rendering the full useGradeEntry hook (its transitive dependency
 * chain exceeds the Vitest worker heap — see useGradeEntry.test.ts).
 */
export function buildGradeEntryEvent(
  subjectId: string | undefined,
  studentCount: number
): { subject_id: string | null; student_count: number } {
  return {
    subject_id: subjectId ?? null,
    student_count: studentCount,
  };
}

/**
 * INV-CONTRACT-006: the letter previewed beside a typed mark — and PERSISTED,
 * since buildGradesToSave sends `letter_grade` and the backend treats an
 * explicit caller letter as authoritative (grades-create-letter.helper) — must
 * come from the SCHOOL'S bands. This used to call autoCalculate.calculateGrade,
 * whose DEFAULT_PERCENTAGE_SCALE (A>=80/B>=70/C>=60/D>=50/F) is a hardcoded
 * ladder no tenant configured, so a school on a Distinction/Merit/Pass scale
 * had "B" written into grades.letter_grade over its own bands.
 *
 * With no bands (unset scale, or a failed read) NO letter is produced: the row
 * then omits letter_grade and the server stamps it from the tenant's ranges.
 */
export function computeGradeOnScoreChange(
  studentId: string,
  score: string,
  assessmentTotalMarks: number | undefined,
  current: GradeData,
  bands?: GradeScaleItem[] | null
): GradeData {
  const scoreValue = score === "" ? null : parseFloat(score);

  if (scoreValue !== null && assessmentTotalMarks) {
    const percentage = (scoreValue / assessmentTotalMarks) * 100;
    return { ...current, score: scoreValue, grade: letterFromScale(percentage, bands) ?? "" };
  }
  return { ...current, score: scoreValue, grade: "" };
}
