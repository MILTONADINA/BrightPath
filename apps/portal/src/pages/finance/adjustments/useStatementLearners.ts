/**
 * PAYER-TEXT-6: the learner is picked from the statement learner list
 * (BP-STATEMENT-VIEW-001), never typed. A failed read stays a failure with a
 * retry; it is never shown as an empty list (INV-TRUTH-001).
 */
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { classifyFinanceAdjustmentsError } from '@/lib/api/financial/finance-adjustments/errors';
import { fetchStudentsForStatements } from '@/lib/api/financial/statement-students';

export type StatementLearnersStatus =
  | 'loading'
  | 'ready'
  | 'failed'
  | 'disabled'
  | 'no_school';

export interface StatementLearners {
  status: StatementLearnersStatus;
  options: ReadonlyArray<readonly [string, string]>;
  labelFor: (id: string) => string;
  retry: () => void;
}

export function useStatementLearners(): StatementLearners {
  const { getCurrentOrganizationId } = useAuth();
  const schoolId = getCurrentOrganizationId();
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<StatementLearnersStatus>('loading');
  const [options, setOptions] = useState<ReadonlyArray<readonly [string, string]>>([]);

  useEffect(() => {
    let current = true;
    setOptions([]);
    if (!schoolId) {
      setStatus('no_school');
      return;
    }
    setStatus('loading');
    fetchStudentsForStatements(schoolId).then(
      (students) => {
        if (!current) return;
        setOptions(
          students.map((s) => [s.id, `${s.profiles.full_name} (${s.admission_number})`] as const),
        );
        setStatus('ready');
      },
      (error: unknown) => {
        if (!current) return;
        const { code } = classifyFinanceAdjustmentsError(error, { effectful: false });
        setStatus(code === 'RELEASE.OPERATION.DISABLED' ? 'disabled' : 'failed');
      },
    );
    return () => {
      current = false;
    };
  }, [schoolId, attempt]);

  const labelFor = useCallback(
    (id: string) => options.find(([value]) => value === id)?.[1] ?? id,
    [options],
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { status, options, labelFor, retry };
}
