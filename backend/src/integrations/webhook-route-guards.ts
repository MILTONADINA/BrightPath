import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { WebhookAdmissionGuard } from './webhook-admission.guard';
import { WebhookCapabilityGuard } from './webhook-capability.guard';

/**
 * Guard chain for every feature-76 webhook controller. Admission is first, so
 * an unadmitted route denies before authentication (FR-001); the capability
 * grant is last and is the authority (role rank never grants it).
 */
export const WEBHOOK_ROUTE_GUARDS = [
  WebhookAdmissionGuard,
  SupabaseGuard,
  RolesGuard,
  WebhookCapabilityGuard,
] as const;
