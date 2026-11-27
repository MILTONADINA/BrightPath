/**
 * Shared report types used by reports.ts and reports-student.ts.
 */

import { SubjectPerformance } from '@/types/common';

export interface StudentReport {
  student: {
    name: string;
    class: string;
    admissionNumber: string;
  };
  term: {
    id: string;
    name: string;
  };
  attendance: {
    total: number;
    present: number;
    absent: number;
    rate: number;
  };
  academics: {
    overallAverage: number;
    totalAssessments: number;
    subjectPerformance: SubjectPerformance[];
  };
  generatedAt: string;
}

export interface StudentReportData {
  report: StudentReport;
}
