/**
 * ADR-007 Amendment 4 points 7 and 10: tenant provisioning needs a
 * PLATFORM_TENANT_LIFECYCLE step-up bound to that ONE request. The backend
 * recomputes both digests from the provisioning request it receives
 * (backend tenant-provisioning-elevation.helper.ts provisioningBinding) and
 * refuses the request when they differ, so nothing here grants authority: a
 * wrong digest only gets a refusal.
 *
 * The digest is SHA-256 over the canonical JSON of the listed fields: keys in
 * the server's sorted order, values exactly as sent. One fixed vector pins the
 * two implementations together (provisioning-step-up-binding.test.ts here and
 * tenant-provisioning-binding.golden.spec.ts in the backend).
 */
import type { ProvisionTenantRequest } from '@/lib/api/platform-tenant-lifecycle';
import type { BffElevationBinding } from './bff-elevation';

/** Domain separation: the control-plane operation both digests name. */
const OPERATION = 'control-plane:platform.tenant.provision';

async function sha256(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `sha256:${hex}`;
}

export async function provisioningStepUpBinding(request: ProvisionTenantRequest): Promise<BffElevationBinding> {
  const [idempotencyKey, evidenceDigest] = await Promise.all([
    sha256(JSON.stringify({ intent_id: request.intent_id, operation: OPERATION })),
    sha256(
      JSON.stringify({
        country_code: request.country_code,
        institution_name: request.institution_name,
        institution_type: request.institution_type,
        intent_id: request.intent_id,
        legal_ack: request.legal_ack,
        operation: OPERATION,
        owner_contact_email: request.owner_contact_email,
        topology: request.topology,
      })
    ),
  ]);
  return { idempotencyKey, evidenceDigest };
}
