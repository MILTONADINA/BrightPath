/**
 * Exam Seating route page (/exams/:id/seating).
 *
 * The route parameter is the exam timetable entry id. No specified source
 * supplies the candidate cohort for an entry yet, so the generator receives no
 * student ids: it shows the stored seating for the entry and keeps generation
 * unavailable (POST /exams/seating/generate requires at least one student id).
 */
import { useParams } from "react-router-dom";
import { ExamSeatingGenerator } from "@/components/exams/ExamSeatingGenerator";

const NO_STUDENT_IDS: string[] = [];

export default function ExamSeatingPage() {
  const { id } = useParams<{ id: string }>();
  return <ExamSeatingGenerator examTimetableEntryId={id ?? ""} studentIds={NO_STUDENT_IDS} />;
}
