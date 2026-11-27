import { type WorkOrderSiteSafety } from '@/hooks/useSecurityOperations';
import { SECURITY_OPS_UI_COPY } from './security-ops-shared';

export const WORK_ORDER_STATUS_COPY: Record<string, string> = {
  open: 'Open',
  assigned: 'Assigned',
  completed: 'Closed with evidence',
};

export const SITE_SAFETY_COPY: Record<WorkOrderSiteSafety, string> = {
  not_decided: SECURITY_OPS_UI_COPY.siteSafetyNotDecided,
  decided_safe: 'The safety authority recorded its own decision: safe to use.',
  decided_not_safe: 'The safety authority recorded its own decision: not safe to use.',
};
