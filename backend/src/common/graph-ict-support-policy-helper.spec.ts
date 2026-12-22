/**
 * BPA-ICT-SUPPORT D2 policy rows (features/feature-20-ict-support.md, graph
 * task PRODUCT-D2-BPA-ICT-SUPPORT). Each case drives the real, nonactivating
 * ICT policy helpers (capability resolution, projections, reference screening,
 * escalation classification and apply admissibility) with no tenant data,
 * provider or secret value, and asserts the Gherkin Then/And clauses.
 */
import {
  ICT_CAPABILITY,
  ICT_CAPABILITY_IMPLIES,
  ICT_EXCLUDED_AUTHORITIES,
  ICT_INTEGRATION_CAPABILITIES,
  ICT_SUPPORT_CAPABILITIES,
  type IctGrantRow,
  assertIctCapabilityClosure,
  isIctCapability,
  resolveIctCapabilityScope,
  scopeCoversLeaf,
  scopeIsEmpty,
} from './capabilities/ict-support.capabilities';
import { ErrorCode } from './errors/error-codes';
import {
  ICT_DEVICE_SELECT,
  toIctCustodyEventView,
  toIctDeviceView,
} from '../it-support/devices/ict-devices-projection.helper';
import { assertApplicable } from '../it-support/integration-changes/ict-integration-changes.helper';
import {
  isAdmittedReferenceKind,
  isSafeOpaqueReference,
} from '../it-support/services/ict-reference.validator';
import { toIctServiceResponse } from '../it-support/services/ict-services.helper';
import {
  ICT_INCIDENT_ONLY_NOTICE,
  classifyIctTicketEscalation,
} from '../it-support/tickets/ict-ticket-escalation.helper';
import { screenIctTicketText } from '../it-support/tickets/ict-ticket-content-screen.helper';
import { toIctTicketDto } from '../it-support/tickets/ict-ticket-projection.helper';
import { closureEvidenceClass } from '../it-support/tickets/ict-ticket-update.helper';

const S1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const S2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const PROPOSER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
const REVIEWER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
const STAFF = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
const NOW = new Date('2026-11-01T00:00:00.000Z');

const grant = (capability: string, organization_id: string | null) => ({
  capability,
  organization_id,
});

function codeOfSync(fn: () => void): string {
  try {
    fn();
    return 'no-error';
  } catch (error) {
    const e = error as { code?: string; getResponse?: () => unknown };
    if (e.code) return e.code;
    return (e.getResponse?.() as { code?: string } | undefined)?.code ?? '?';
  }
}

describe('IctSupport policy helper', () => {
  it('BP-ICT-DEVICE-INVENTORY-AC-001 inventory visibility reveals no credentials', () => {
    // Given a stored device row that (through a later column) also carries
    // credentials and private device content.
    const raw = {
      id: 'dev-1',
      organization_id: S1,
      asset_tag: 'LAP-0042',
      type: 'laptop',
      status: 'active',
      current_custodian_id: STAFF,
      location: 'Library',
      version: 2,
      created_at: NOW,
      updated_at: NOW,
      tenant_id: 'tenant-x',
      serial_number: 'SN-PRIVATE-77',
      mac_address: 'aa:bb:cc:dd:ee:ff',
      password: 'Spring#2025',
      notes: 'BitLocker key 1234-5678',
    };
    // When the inventory projection is built.
    const view = toIctDeviceView(raw as never);
    // Then only the minimized allowlist is visible: no credential or content.
    expect(Object.keys(view).sort()).toEqual(
      Object.keys(ICT_DEVICE_SELECT).sort(),
    );
    const text = JSON.stringify(view);
    for (const leaked of [
      'SN-PRIVATE-77',
      'aa:bb:cc',
      'Spring#2025',
      'BitLocker',
      'tenant-x',
    ]) {
      expect(text).not.toContain(leaked);
    }
    // And no implied impersonation grant: inventory implies only itself and
    // an inventory grant resolves no excluded authority.
    expect(ICT_CAPABILITY_IMPLIES[ICT_CAPABILITY.INVENTORY_READ]).toEqual([
      ICT_CAPABILITY.INVENTORY_READ,
    ]);
    const inventoryGrants: IctGrantRow[] = [
      grant(ICT_CAPABILITY.INVENTORY_READ, S1),
      grant(ICT_CAPABILITY.INVENTORY_WRITE, S1),
    ];
    for (const excluded of ICT_EXCLUDED_AUTHORITIES) {
      expect(isIctCapability(excluded)).toBe(false);
      expect(
        scopeIsEmpty(
          resolveIctCapabilityScope(inventoryGrants, excluded as never),
        ),
      ).toBe(true);
    }
    // And changed custody keeps both ends of the transition in history.
    expect(
      toIctCustodyEventView({
        id: 'ev-2',
        device_id: 'dev-1',
        sequence_no: 2,
        from_custodian_id: STAFF,
        to_custodian_id: null,
        effective_at: NOW,
        reason: 'Returned to store',
        actor_id: PROPOSER,
      }),
    ).toEqual(
      expect.objectContaining({
        sequence_no: 2,
        from_custodian_id: STAFF,
        to_custodian_id: null,
      }),
    );
  });

  it('BP-ICT-INTEGRATION-ADMIN-AC-001 ordinary helpdesk access cannot change provider credentials', () => {
    // Given the full ordinary helpdesk capability set at S1.
    const helpdesk: IctGrantRow[] = ICT_SUPPORT_CAPABILITIES.map((c) =>
      grant(c, S1),
    );
    // Then it resolves no integration-admin capability at any leaf.
    for (const capability of ICT_INTEGRATION_CAPABILITIES) {
      expect(
        scopeIsEmpty(resolveIctCapabilityScope(helpdesk, capability)),
      ).toBe(true);
    }
    // And a reviewed change whose evidence, account or environment is missing
    // or stale refuses the configuration effect.
    const binding = {
      provider_account_ref: 'acct.email-1',
      environment: 'sandbox',
    };
    const approved = {
      id: 'chg-1',
      service_id: 'svc-1',
      state: 'approved',
      proposed_by: PROPOSER,
      reviewed_by: REVIEWER,
      reviewer_evidence_ref: 'evidence.ticket-7',
      provider_account_ref: 'acct.email-1',
      environment: 'sandbox',
      reviewed_provider_account_ref: 'acct.email-1',
      reviewed_environment: 'sandbox',
      version: 2,
    };
    const check = (
      change: Record<string, unknown>,
      service: Record<string, unknown> = binding,
    ) =>
      codeOfSync(() =>
        assertApplicable(change as never, service as never, approved.version),
      );
    expect(check({ ...approved, reviewer_evidence_ref: null })).toBe(
      ErrorCode.ICT_INTEGRATION_REVIEWER_REQUIRED,
    );
    expect(check({ ...approved, reviewed_by: PROPOSER })).toBe(
      ErrorCode.ICT_INTEGRATION_REVIEWER_REQUIRED,
    );
    expect(check({ ...approved, reviewed_environment: 'production' })).toBe(
      ErrorCode.ICT_INTEGRATION_STALE_BINDING,
    );
    expect(
      check(approved, { ...binding, provider_account_ref: 'acct.email-2' }),
    ).toBe(ErrorCode.ICT_INTEGRATION_STALE_BINDING);
    expect(check(approved)).toBe('no-error');
  });

  it('BP-ICT-SERVICE-INVENTORY-AC-001 a service record cannot authorize production credentials', () => {
    // Given a service record bound to a production environment.
    const record = toIctServiceResponse({
      id: 'svc-1',
      organization_id: S1,
      name: 'Payments',
      owner_id: STAFF,
      status: 'in_use',
      approved_reference_kind: null,
      approved_reference: null,
      approved_reference_label: null,
      provider_account_ref: 'acct.pay-1',
      environment: 'production',
      separate_authority_dependencies: [
        'BP-INT-PROVIDER-001',
        'BP-RELEASE-ACTIVATION-001',
      ],
      version: 1,
      created_at: NOW,
      updated_at: NOW,
    } as never);
    // Then the record grants neither provider activation nor secret access,
    // and names the separate authorities it depends on.
    expect(record.grants_provider_activation).toBe(false);
    expect(record.grants_secret_access).toBe(false);
    expect(record.separate_authority_dependencies).toEqual([
      'BP-INT-PROVIDER-001',
      'BP-RELEASE-ACTIVATION-001',
    ]);
    // And only approved, opaque references are storable: credential-shaped
    // values and unapproved reference kinds are refused.
    expect(isSafeOpaqueReference('acct.email-1')).toBe(true);
    for (const credential of [
      // Assemble the live Stripe-shaped rejection fixture from short fragments.
      ['sk_l', 'ive_', '51Ha', 'bcde', 'fghi', 'j'].join(''),
      'password=hunter2',
      'bearer.abc',
      // Assemble the uppercase cloud access ID and its sixteen-character suffix at runtime.
      ['AKIA', 'ABCD', 'EFGH', 'IJKL', 'MNOP'].join(''),
    ]) {
      expect(isSafeOpaqueReference(credential)).toBe(false);
    }
    expect(isAdmittedReferenceKind('oauth_client')).toBe(false);
    expect(isAdmittedReferenceKind('provider_account')).toBe(false);
  });

  it('BP-ICT-SUPPORT-AUTHORITY-AC-001 an ict support role reads an authorized minimized ticket/device', () => {
    // Given a technician with ticket/inventory read for S1 only, plus rows
    // that must never grant: wildcards, role labels, excluded authorities and
    // a bare NULL leaf.
    const grants: IctGrantRow[] = [
      grant(ICT_CAPABILITY.TICKET_READ, S1),
      grant(ICT_CAPABILITY.INVENTORY_READ, S1),
      grant('*', S2),
      grant('ict.*', S2),
      grant('TECHNICIAN', S2),
      grant('secret.inspect', S2),
      grant('identity.impersonate', S2),
      grant(ICT_CAPABILITY.TICKET_READ, null),
    ];
    // Then the resolved read scope covers S1 and nothing else.
    const read = resolveIctCapabilityScope(grants, ICT_CAPABILITY.TICKET_READ);
    expect(read).toEqual({
      capability: ICT_CAPABILITY.TICKET_READ,
      tenantWide: false,
      organizationIds: [S1],
    });
    expect(scopeCoversLeaf(read, S1)).toBe(true);
    expect(scopeCoversLeaf(read, S2)).toBe(false);
    expect(scopeCoversLeaf(read, null)).toBe(false);
    for (const capability of [
      ICT_CAPABILITY.TICKET_CLOSE,
      ICT_CAPABILITY.SERVICE_WRITE,
      ...ICT_INTEGRATION_CAPABILITIES,
    ]) {
      expect(scopeIsEmpty(resolveIctCapabilityScope(grants, capability))).toBe(
        true,
      );
    }
    // And no ICT capability may imply secret inspection or impersonation.
    expect(() =>
      assertIctCapabilityClosure({
        [ICT_CAPABILITY.TICKET_READ]: ['secret.inspect'],
      }),
    ).toThrow(/excluded authority/);
    // And the ticket read projection is minimized.
    const dto = toIctTicketDto({
      id: 't-1',
      organization_id: S1,
      title: 'Projector',
      description: null,
      category: 'hardware',
      priority: 'low',
      status: 'open',
      requested_by: STAFF,
      assigned_to: null,
      resolution_note: null,
      resolution_evidence_class: null,
      escalation_class: 'NONE',
      version: 1,
      resolved_at: null,
      created_at: NOW,
      updated_at: NOW,
      tenant_id: 'tenant-x',
      intent_id: 'intent-x',
      resolution_evidence_ref: 'provider-receipt-x',
    } as never);
    expect(dto).not.toHaveProperty('tenant_id');
    expect(dto).not.toHaveProperty('intent_id');
    expect(JSON.stringify(dto)).not.toContain('provider-receipt-x');
  });

  it('BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation', () => {
    // Given requests that ask for recovery, impersonation or production.
    expect(
      classifyIctTicketEscalation({
        title: 'Please reset my password',
        description: null,
      }),
    ).toBe('IDENTITY_RECOVERY_REQUEST');
    expect(
      classifyIctTicketEscalation({
        title: 'Log in as the principal to fix her mail',
        description: null,
      }),
    ).toBe('IMPERSONATION_REQUEST');
    expect(
      classifyIctTicketEscalation({
        title: 'Urgent',
        description: 'deploy to production tonight',
      }),
    ).toBe('PRODUCTION_ACCESS_REQUEST');
    expect(
      classifyIctTicketEscalation({ title: 'Printer jam', description: null }),
    ).toBe('NONE');
    // Then they are recorded as incidents only.
    expect(ICT_INCIDENT_ONLY_NOTICE).toMatch(/recorded as an incident only/);
    // And unsafe diagnostic content is excluded.
    const screened = screenIctTicketText('my password: Spring#2025 fails');
    expect(screened.text).not.toContain('Spring#2025');
    expect(screened.removed).toContain('password');
    // And closure without evidence claims no provider effect.
    expect(closureEvidenceClass('resolved', undefined)).toBe(
      'RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED',
    );
    expect(closureEvidenceClass('in_progress', undefined)).toBeNull();
  });
});
