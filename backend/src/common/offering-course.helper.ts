/**
 * Feature 89 FR-021.6: the course an offering teaches. A new offering names a
 * published university course (J103); one stored earlier names a legacy course
 * and keeps reading it.
 */
export const OFFERING_UNIVERSITY_COURSE = {
  select: {
    id: true,
    code: true,
    name: true,
    credits: true,
    lecture_hours: true,
    lab_hours: true,
    tutorial_hours: true,
  },
} as const;

interface LegacyCourse {
  id?: string;
  course_code?: string;
  course_name?: string;
  credit_hours?: number;
  theory_hours?: number | null;
  practical_hours?: number | null;
}

interface UniversityCourse {
  id: string;
  code: string;
  name: string;
  credits: number;
  lecture_hours: number | null;
  lab_hours: number | null;
  tutorial_hours: number | null;
}

export function offeringCourse(row: {
  courses?: LegacyCourse | null;
  university_courses?: UniversityCourse | null;
}) {
  const course = row.university_courses;
  if (row.courses || !course) {
    const legacy = row.courses ?? {};
    return {
      id: legacy.id ?? '',
      course_code: legacy.course_code ?? '',
      course_name: legacy.course_name ?? '',
      credit_hours: legacy.credit_hours ?? 0,
      theory_hours: legacy.theory_hours ?? 0,
      practical_hours: legacy.practical_hours ?? 0,
    };
  }
  return {
    id: course.id,
    course_code: course.code,
    course_name: course.name,
    credit_hours: course.credits,
    theory_hours: (course.lecture_hours ?? 0) + (course.tutorial_hours ?? 0),
    practical_hours: course.lab_hours ?? 0,
  };
}
