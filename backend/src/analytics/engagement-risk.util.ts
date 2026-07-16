// Pure at-risk-student scoring. Consumes FULL-SET DB aggregates
// (grades.groupBy _avg + attendance_entries.groupBy _count) rather than a
// capped page. A single global take:500 window dropped every row for students
// past the cap, collapsing their average to 0 and false-flagging them with
// 'Low academic performance'. Here each student is scored from their OWN full
// data, and a student with no scorable grades is treated as SAFE (no academic
// penalty) — never defaulted to 0/at-risk — mirroring missing attendance which
// defaults to the safe 100% value.

type StudentRow = {
  id: string;
  admission_number: string | null;
  profiles: { full_name: string | null } | null;
};

type GradeAggRow = {
  student_id: string;
  _avg: { marks_obtained: unknown };
};

type AttendanceAggRow = {
  student_id: string;
  status: string | null;
  _count: { _all: number };
};

export interface AtRiskStudent {
  id: string;
  name: string;
  admissionNumber: string;
  class: string;
  riskScore: number;
  riskLevel: 'high' | 'medium' | 'low';
  reasons: string[];
  averageGrade: number;
  attendanceRate: number;
}

export function computeAtRiskStudents(
  students: StudentRow[],
  gradeAgg: GradeAggRow[],
  attendanceAgg: AttendanceAggRow[],
): AtRiskStudent[] {
  // Average grade per student over that student's FULL grade set. A null _avg
  // (no scorable marks) is kept as null → the student is NOT assessed for
  // academic risk rather than defaulted to 0.
  const avgByStudent = new Map<string, number | null>();
  for (const g of gradeAgg) {
    const avg = g._avg?.marks_obtained;
    avgByStudent.set(g.student_id, avg == null ? null : Number(avg));
  }

  // Present/total attendance per student over the FULL set.
  const attByStudent = new Map<string, { present: number; total: number }>();
  for (const a of attendanceAgg) {
    const cur = attByStudent.get(a.student_id) || { present: 0, total: 0 };
    const n = a._count?._all || 0;
    cur.total += n;
    if (a.status === 'present') cur.present += n;
    attByStudent.set(a.student_id, cur);
  }

  const atRiskStudents: AtRiskStudent[] = [];

  for (const student of students) {
    const avgScore = avgByStudent.get(student.id) ?? null;

    const att = attByStudent.get(student.id);
    const attendanceRate =
      att && att.total > 0 ? (att.present / att.total) * 100 : 100;

    let riskScore = 0;
    const reasons: string[] = [];

    // Only assess academic risk when the student HAS scorable grades — a student
    // with zero grades must not be false-flagged 'Low academic performance'.
    if (avgScore != null) {
      if (avgScore < 50) {
        riskScore += 40;
        reasons.push('Low academic performance');
      } else if (avgScore < 60) {
        riskScore += 20;
        reasons.push('Below average grades');
      }
    }

    if (attendanceRate < 75) {
      riskScore += 40;
      reasons.push('Poor attendance');
    } else if (attendanceRate < 85) {
      riskScore += 20;
      reasons.push('Declining attendance');
    }

    if (riskScore < 40) continue;

    atRiskStudents.push({
      id: student.id,
      name: student.profiles?.full_name || 'Unknown',
      admissionNumber: student.admission_number || 'N/A',
      class: 'Unknown',
      riskScore: Math.min(100, riskScore),
      riskLevel: riskScore >= 70 ? 'high' : riskScore >= 50 ? 'medium' : 'low',
      reasons,
      averageGrade: avgScore != null ? Math.round(avgScore) : 0,
      attendanceRate: Math.round(attendanceRate),
    });
  }

  return atRiskStudents.sort((a, b) => b.riskScore - a.riskScore);
}
