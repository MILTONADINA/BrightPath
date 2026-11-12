import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';
import { exportAssessmentGrades, exportStudentReport } from '@/lib/exportUtils';
import type { Assessment, GradeStatistics } from '@/lib/api/grades';

interface ExportMessages {
  empty: string;
  success: string;
  failure: string;
}

function useExclusiveExport(action: () => Promise<boolean | void>, messages: ExportMessages) {
  const running = useRef(false);
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setIsExporting(true);
    try {
      // FR-008: false = the browser built no file (server request or refusal shown).
      if ((await action()) !== false) toast.success(messages.success);
    } catch (error) {
      if (error instanceof Error && error.message === messages.empty) {
        toast.error(messages.empty);
      } else {
        toast.error(messages.failure);
      }
    } finally {
      running.current = false;
      setIsExporting(false);
    }
  }, [action, messages.empty, messages.failure, messages.success]);

  return { handleExport, isExporting };
}

export function useAssessmentGradeExport(
  grades: unknown[] | undefined,
  assessment: Assessment | undefined,
  stats: GradeStatistics | undefined,
) {
  const action = useCallback(async () => {
    if (!grades?.length) throw new Error('No grades to export');
    if (!assessment) throw new Error('Assessment unavailable');
    return exportAssessmentGrades(grades, assessment, stats);
  }, [assessment, grades, stats]);

  return useExclusiveExport(action, {
    empty: 'No grades to export',
    success: 'Grades exported successfully',
    failure: 'Failed to export grades',
  });
}

export function useStudentGradeExport(studentName: string, grades: unknown[]) {
  const action = useCallback(async () => {
    if (!grades.length) throw new Error('No grades to export');
    return exportStudentReport(studentName, grades);
  }, [grades, studentName]);

  return useExclusiveExport(action, {
    empty: 'No grades to export',
    success: 'Report exported successfully',
    failure: 'Failed to export report',
  });
}
