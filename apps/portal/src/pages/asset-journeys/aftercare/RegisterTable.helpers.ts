import type { RegisterState } from '@/lib/api/asset-journeys-aftercare';

export const REGISTER_STATE_CHIP: Record<
  RegisterState,
  { label: string; color: 'success' | 'error' | 'warning' | 'default' }
> = {
  ACTIVE: { label: 'In register', color: 'success' },
  DISPOSED: { label: 'Disposed — not available', color: 'default' },
  MISSING: { label: 'Missing', color: 'error' },
  OUT_OF_SERVICE: { label: 'Out of service', color: 'warning' },
};
