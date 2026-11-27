/**
 * US-20.4 (BP-ICT-SERVICE-INVENTORY-AC-001): "A service record cannot authorize
 * production credentials or enable an integration; it stores only approved
 * references and owner/status metadata with explicit separate authority
 * dependencies." Written, not run (owner order 2026-11-10).
 */
import { AuditService } from '../../audit/audit.service';
import { createIctAdminFakePrisma } from './ict-admin.fake-prisma';
import { ADMIN_A, OWNER, S1, TENANT, scopeFor } from './ict-admin.test-support';
import type {
  IctServiceCreateDto,
  IctServiceUpdateDto,
} from './ict-services.dto';
import { IctServicesService } from './ict-services.service';

const CHANGE_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';

describe('US-20.4 Record service and integration dependencies without activating anything', () => {
  function given() {
    const fake = createIctAdminFakePrisma();
    fake.seed('profiles', {
      id: OWNER,
      tenant_id: TENANT,
      organization_id: S1,
    });
    const service = new IctServicesService(
      fake.prisma as never,
      new AuditService(fake.prisma as never),
    );
    return { fake, service };
  }

  it('Given an ICT administrator at S1, When they register a named dependency, Then only metadata and explicit separate authorities persist', async () => {
    const { fake, service } = given();
    const record = await service.create(scopeFor('ict.service.write'), {
      intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddd41',
      organization_id: S1,
      name: 'Transactional email',
      owner_id: OWNER,
      status: 'planned',
      provider_account_ref: 'acct.email-1',
      environment: 'sandbox',
      separate_authority_dependencies: [
        'BP-INT-PROVIDER-001',
        'BP-ICT-INTEGRATION-ADMIN-001',
      ],
    } as IctServiceCreateDto);

    const stored = fake.rowsOf('ict_service_records')[0];
    expect(Object.keys(stored).sort()).toEqual([
      'approved_reference',
      'approved_reference_kind',
      'approved_reference_label',
      'created_at',
      'created_by',
      'environment',
      'id',
      'name',
      'organization_id',
      'owner_id',
      'provider_account_ref',
      'separate_authority_dependencies',
      'status',
      'tenant_id',
      'updated_at',
      'updated_by',
      'version',
    ]);
    expect(record.separate_authority_dependencies).toEqual([
      'BP-INT-PROVIDER-001',
      'BP-ICT-INTEGRATION-ADMIN-001',
    ]);
    expect(record.grants_provider_activation).toBe(false);
    expect(record.grants_secret_access).toBe(false);
    expect(fake.rowsOf('ict_integration_changes')).toHaveLength(0);
  });

  it('And updating the record (even its current binding) changes no integration change state', async () => {
    const { fake, service } = given();
    const record = await service.create(scopeFor('ict.service.write'), {
      intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddd42',
      organization_id: S1,
      name: 'Payments sandbox',
      owner_id: OWNER,
      status: 'in_use',
      provider_account_ref: 'acct.pay-1',
      environment: 'sandbox',
      separate_authority_dependencies: ['BP-INT-PROVIDER-001'],
    } as IctServiceCreateDto);
    fake.seed('ict_integration_changes', {
      id: CHANGE_ID,
      tenant_id: TENANT,
      organization_id: S1,
      service_id: record.id,
      provider_account_ref: 'acct.pay-1',
      environment: 'sandbox',
      configuration_ref: 'cfg.1',
      state: 'approved',
      proposed_by: ADMIN_A,
      reviewed_by: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
      reviewed_provider_account_ref: 'acct.pay-1',
      reviewed_environment: 'sandbox',
      reviewer_evidence_ref: 'ev.1',
      version: 2,
      created_at: new Date(),
    });
    const before = JSON.stringify(fake.rowsOf('ict_integration_changes'));

    await service.update(scopeFor('ict.service.write'), record.id, {
      intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddd43',
      version: 1,
      provider_account_ref: 'acct.pay-2',
      status: 'retired',
    } as IctServiceUpdateDto);

    expect(JSON.stringify(fake.rowsOf('ict_integration_changes'))).toBe(before);
    const audit = fake.rowsOf('audit_logs');
    expect(audit.map((a) => a.action)).toEqual(['CREATE', 'UPDATE']);
    expect(JSON.stringify(audit)).not.toContain('acct.pay-2');
  });
});
