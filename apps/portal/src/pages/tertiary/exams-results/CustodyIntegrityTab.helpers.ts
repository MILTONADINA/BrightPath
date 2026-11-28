export function incidentStatusLabel(status: string): string {
  if (status === 'suspected') return 'Suspicion under review (not a finding)';
  if (status === 'denied') return 'Substitution refused';
  return 'Status not recognised';
}
