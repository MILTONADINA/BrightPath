export class CreateAssignmentDto {
  title: string;
  description?: string;
  instructions?: string;
  assignment_type: string;
  course_id: string;
  class_section_id: string; // Mapped to class_id
  subject_id?: string;
  term_id: string;
  due_date: string;
  total_points: number; // Mapped to max_score
  status?: string;
}
