import type { KCPEStudentProgress } from '@/lib/api/institution';

export type KCPEProgressStatus = KCPEStudentProgress['status'];

export function nextKCPEProgressStatus(
  status: KCPEProgressStatus,
): 'in_progress' | 'completed' | null {
  if (status === 'not_started') return 'in_progress';
  if (status === 'in_progress') return 'completed';
  return null;
}

export function kcpeProgressActionLabel(status: KCPEProgressStatus): string {
  if (status === 'not_started') return 'Start';
  if (status === 'in_progress') return 'Mark complete';
  return 'Completed';
}
