// Pure at-risk-student scoring extracted verbatim from
// AdvancedEngagementService.getStudentsAtRisk to honour the god-files limit.
// No behaviour change: identical thresholds, slicing windows, and ordering.

type StudentRow = {
  id: string;
  admission_number: string | null;
  profiles: { full_name: string | null } | null;
};

type GradeRow = {
  student_id: string;
  marks_obtained: unknown;
  created_at: Date | null;
};

type AttendanceRow = {
  student_id: string;
  status: string | null;
  created_at: Date | null;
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

function groupByStudent<T extends { student_id: string }>(
  rows: T[],
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    if (!map.has(row.student_id)) map.set(row.student_id, []);
    map.get(row.student_id)!.push(row);
  }
  return map;
}

export function computeAtRiskStudents(
  students: StudentRow[],
  allGrades: GradeRow[],
  allAttendance: AttendanceRow[],
): AtRiskStudent[] {
  const gradesByStudent = groupByStudent(allGrades);
  const attendanceByStudent = groupByStudent(allAttendance);

  const atRiskStudents: AtRiskStudent[] = [];

  for (const student of students) {
    const grades = (gradesByStudent.get(student.id) || []).slice(0, 10);
    const avgScore =
      grades.length > 0
        ? grades.reduce((sum, g) => sum + (Number(g.marks_obtained) || 0), 0) /
          grades.length
        : 0;

    const attendance = (attendanceByStudent.get(student.id) || []).slice(0, 30);
    const presentCount = attendance.filter(
      (a) => a.status === 'present',
    ).length;
    const attendanceRate =
      attendance.length > 0 ? (presentCount / attendance.length) * 100 : 100;

    let riskScore = 0;
    const reasons: string[] = [];

    if (avgScore < 50) {
      riskScore += 40;
      reasons.push('Low academic performance');
    } else if (avgScore < 60) {
      riskScore += 20;
      reasons.push('Below average grades');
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
      averageGrade: Math.round(avgScore),
      attendanceRate: Math.round(attendanceRate),
    });
  }

  return atRiskStudents.sort((a, b) => b.riskScore - a.riskScore);
}
