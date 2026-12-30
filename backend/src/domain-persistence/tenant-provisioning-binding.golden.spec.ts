/**
 * ADR-007 Amendment 4 point 7 (INV-AUTHZ-152): the digests that bind a
 * PLATFORM_TENANT_LIFECYCLE step-up to ONE provisioning request. The portal
 * computes the same two values before it asks for the step-up
 * (apps/portal/src/lib/web-session/provisioning-step-up-binding.ts); this
 * fixed vector is the same one its test pins, so a change to either side's
 * canonical form fails on both.
 */
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';
import { provisioningBinding } from './tenant-provisioning-elevation.helper';

const GOLDEN: DomainPersistenceProvisionTenantDto = {
  owner_contact_email: 'owner@golden.example',
  country_code: 'KE',
  institution_type: 'secondary_school',
  institution_name: 'Shule ya Sekondari "Mwangaza" – Nairobi é',
  legal_ack: true,
  topology: 'STANDALONE',
  intent_id: '00000000-0000-4000-8000-0000000000a1',
};
const GOLDEN_BINDING = {
  idempotencyKey:
    'sha256:ab9604b7371faa1d38b7da723e285cc067eb22f03cf918cc0a812b0655bcfb43',
  evidenceDigest:
    'sha256:2eaddf389f32f0a025b7f91ed31d909448eb297b33662f0a28bc409147aa9ba7',
};

describe('provisioningBinding golden vector shared with the portal (INV-AUTHZ-152)', () => {
  it('answers the fixed digests for the fixed request', () => {
    expect(provisioningBinding(GOLDEN)).toEqual(GOLDEN_BINDING);
  });

  it('is independent of the field order of the request object', () => {
    const reordered: DomainPersistenceProvisionTenantDto = {
      intent_id: GOLDEN.intent_id,
      topology: GOLDEN.topology,
      legal_ack: GOLDEN.legal_ack,
      institution_name: GOLDEN.institution_name,
      institution_type: GOLDEN.institution_type,
      country_code: GOLDEN.country_code,
      owner_contact_email: GOLDEN.owner_contact_email,
    };
    expect(provisioningBinding(reordered)).toEqual(GOLDEN_BINDING);
  });

  it('binds every semantic field: changing one changes the evidence digest', () => {
    const changes: Partial<DomainPersistenceProvisionTenantDto>[] = [
      { owner_contact_email: 'other@golden.example' },
      { country_code: 'UG' },
      { institution_type: 'primary_school' },
      { institution_name: 'Another school' },
      { topology: 'GROUP' },
      { intent_id: '00000000-0000-4000-8000-0000000000a2' },
    ];
    for (const change of changes)
      expect(
        provisioningBinding({ ...GOLDEN, ...change }).evidenceDigest,
      ).not.toBe(GOLDEN_BINDING.evidenceDigest);
  });
});
