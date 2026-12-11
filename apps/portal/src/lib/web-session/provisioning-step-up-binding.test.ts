/**
 * ADR-007 Amendment 4 point 7 (INV-AUTHZ-152): the provisioning step-up
 * binding the portal sends is the one the backend recomputes. The vector is
 * the same fixed request and digests as the backend
 * tenant-provisioning-binding.golden.spec.ts; change one side and both fail.
 */
import { describe, expect, it } from 'vitest';
import type { ProvisionTenantRequest } from '@/lib/api/platform-tenant-lifecycle';
import { isBffElevationBinding } from './bff-elevation';
import { provisioningStepUpBinding } from './provisioning-step-up-binding';

const GOLDEN: ProvisionTenantRequest = {
  owner_contact_email: 'owner@golden.example',
  country_code: 'KE',
  institution_type: 'secondary_school',
  institution_name: 'Shule ya Sekondari "Mwangaza" \u2013 Nairobi \u00e9',
  legal_ack: true,
  topology: 'STANDALONE',
  intent_id: '00000000-0000-4000-8000-0000000000a1',
};
const GOLDEN_BINDING = {
  idempotencyKey: 'sha256:ab9604b7371faa1d38b7da723e285cc067eb22f03cf918cc0a812b0655bcfb43',
  evidenceDigest: 'sha256:2eaddf389f32f0a025b7f91ed31d909448eb297b33662f0a28bc409147aa9ba7',
};

describe('provisioningStepUpBinding (ADR-007 Amendment 4 point 7)', () => {
  it('answers the golden digests the backend computes for the same request', async () => {
    const binding = await provisioningStepUpBinding(GOLDEN);
    expect(binding).toEqual(GOLDEN_BINDING);
    expect(isBffElevationBinding(binding)).toBe(true);
  });

  it('does not depend on the order the caller listed the fields in', async () => {
    const reordered: ProvisionTenantRequest = {
      intent_id: GOLDEN.intent_id,
      topology: GOLDEN.topology,
      legal_ack: GOLDEN.legal_ack,
      institution_name: GOLDEN.institution_name,
      institution_type: GOLDEN.institution_type,
      country_code: GOLDEN.country_code,
      owner_contact_email: GOLDEN.owner_contact_email,
    };
    expect(Object.keys(reordered)).toEqual(Object.keys(GOLDEN).reverse());
    expect(await provisioningStepUpBinding(reordered)).toEqual(GOLDEN_BINDING);
  });

  it.each([
    ['owner_contact_email', 'other@golden.example'],
    ['country_code', 'UG'],
    ['institution_type', 'primary_school'],
    ['institution_name', 'Another school'],
    ['topology', 'GROUP'],
  ] as const)('a different %s changes the evidence digest and keeps the idempotency key', async (field, value) => {
    const binding = await provisioningStepUpBinding({ ...GOLDEN, [field]: value });
    expect(binding.evidenceDigest).not.toBe(GOLDEN_BINDING.evidenceDigest);
    expect(binding.idempotencyKey).toBe(GOLDEN_BINDING.idempotencyKey);
  });

  it('a different intent changes both digests', async () => {
    const binding = await provisioningStepUpBinding({ ...GOLDEN, intent_id: '00000000-0000-4000-8000-0000000000a2' });
    expect(binding.idempotencyKey).not.toBe(GOLDEN_BINDING.idempotencyKey);
    expect(binding.evidenceDigest).not.toBe(GOLDEN_BINDING.evidenceDigest);
  });

  it('never carries a field the backend does not bind (no role, owner or subject key reaches the digest)', async () => {
    const extra = { ...GOLDEN, role: 'platform_operator', tenant_id: 'chosen-by-caller' };
    expect(await provisioningStepUpBinding(extra)).toEqual(GOLDEN_BINDING);
  });
});
