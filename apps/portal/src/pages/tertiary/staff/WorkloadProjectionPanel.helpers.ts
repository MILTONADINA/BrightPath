export const workloadQueryKey = (organizationId: string, staffId: string) =>
  ['tertiary-staff', 'workload', organizationId, staffId] as const;
