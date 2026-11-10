/**
 * BPB-PROVIDER-CUSTODY - retained Edge Function registry (FR-011, US-73.4).
 *
 * Every Edge Function the backend may invoke has a stable release ID, an
 * explicit caller set limited to the backend and named providers, and tenant
 * and effect gates. A function absent from this registry, or not RETAINED,
 * may not be invoked: it is never a client business-data shortcut.
 *
 * The retention decision is an operations-owner act ("Edge Function retention
 * list and deployment", spec Open questions). Until it is recorded, only the
 * three functions the backend demonstrably invokes are RETAINED; provider
 * webhooks are NOT_RETAINED (O-55-6: NestJS owns raw-byte verification and no
 * webhook function is deployed); every other function is RETENTION_UNDECIDED,
 * which admits no caller.
 */

export type EdgeRetention = 'RETAINED' | 'NOT_RETAINED' | 'RETENTION_UNDECIDED';
export type EdgeCaller = 'backend' | `provider:${string}`;
export type EdgeEffect = 'notification' | 'none';

export interface EdgeFunctionRegistration {
  name: string;
  release_id: string;
  retention: EdgeRetention;
  callers: readonly EdgeCaller[];
  /** The function MUST derive tenant from a server-issued claim. */
  tenant_gate: 'server_derived_tenant' | 'none';
  effect: EdgeEffect;
  /** Backend source files that invoke it (checked by the sweep spec). */
  backend_call_sites: readonly string[];
}

const RETAINED: readonly EdgeFunctionRegistration[] = [
  {
    name: 'send-invitation-email',
    release_id: 'EDGE.SEND_INVITATION_EMAIL.R1',
    retention: 'RETAINED',
    callers: ['backend'],
    tenant_gate: 'server_derived_tenant',
    effect: 'notification',
    backend_call_sites: [
      'src/queues/provisioning-attempt-reconciliation.helper.ts',
    ],
  },
  {
    name: 'send-sms',
    release_id: 'EDGE.SEND_SMS.R1',
    retention: 'RETAINED',
    callers: ['backend'],
    tenant_gate: 'server_derived_tenant',
    effect: 'notification',
    backend_call_sites: [
      'src/communication/communications-dispatch.helper.ts',
      'src/finance/finance-reminder-delivery.helper.ts',
    ],
  },
  {
    name: 'send-whatsapp',
    release_id: 'EDGE.SEND_WHATSAPP.R1',
    retention: 'RETAINED',
    callers: ['backend'],
    tenant_gate: 'server_derived_tenant',
    effect: 'notification',
    backend_call_sites: ['src/finance/finance-reminder-delivery.helper.ts'],
  },
];

/** O-55-6: provider webhooks are owned by NestJS, never deployed as Edge. */
const WEBHOOKS = [
  'airtel-webhook',
  'mpesa-webhook',
  'mtn-webhook',
  'stripe-webhook',
  'whatsapp-webhook',
];

function notRetained(name: string): EdgeFunctionRegistration {
  return {
    name,
    release_id: `EDGE.${name.toUpperCase().replace(/-/g, '_')}.UNRELEASED`,
    retention: 'NOT_RETAINED',
    callers: [],
    tenant_gate: 'none',
    effect: 'none',
    backend_call_sites: [],
  };
}

export const EDGE_FUNCTION_REGISTRY: readonly EdgeFunctionRegistration[] = [
  ...RETAINED,
  ...WEBHOOKS.map(notRetained),
];

export function registrationFor(
  name: string,
): EdgeFunctionRegistration | null {
  return EDGE_FUNCTION_REGISTRY.find((r) => r.name === name) ?? null;
}

/** FR-011: may this caller invoke this function? Unknown => no. */
export function edgeInvocationAdmitted(
  name: string,
  caller: EdgeCaller,
): boolean {
  const reg = registrationFor(name);
  return (
    !!reg &&
    reg.retention === 'RETAINED' &&
    reg.callers.includes(caller) &&
    reg.tenant_gate === 'server_derived_tenant'
  );
}
