import { type SecurityRoundView } from '@/hooks/useSecurityOperations';

export const ROUND_STATE_COPY: Record<SecurityRoundView['state'], string> = {
  incomplete: 'Incomplete',
  flagged: "Flagged: some observations do not meet the school's rule",
  completed: "Every required checkpoint met the school's rule (server-computed)",
};
