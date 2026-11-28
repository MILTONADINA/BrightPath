export function supervisionCapacityKey(projectId: string, supervisorId: string | null | undefined) {
  return ['research-supervision', 'capacity', projectId, supervisorId ?? 'self'] as const;
}
