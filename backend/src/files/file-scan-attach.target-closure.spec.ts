import { FileScanAttachService } from './file-scan-attach.service';
import { FilePromotionService } from './file-promotion.service';
import type { FileScannerPort } from './file-scanner.port';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  scope,
  seedQuarantined,
} from './file-lifecycle.spec-helper';
import { FILE_ISSUANCE_GRANTS } from '../common/capabilities/file-issuance.capabilities';
import { asPrisma } from '../common/testing/in-memory-where';

/**
 * IFE-42 (input plan F-05): FileScanAttachService.attach stores any
 * pattern-valid entity_type and any UUID without resolving the target record.
 * The closed allowlist of attachable record types (and the write authority
 * per type) is not settled by features 54/15, so the target check is a
 * STOPPED-DECISION. Until it lands, the only closure is that no role holds
 * `file.attach`. These guards fail if that closure is removed, forcing the
 * target check to be designed before any attach grant ships.
 */
const scanner: FileScannerPort = {
  policyVersion: 'test-policy-1',
  scan: async () => 'CLEAN',
};

const HOSTILE_TARGET = {
  entityType: 'tenant_billing_invoice',
  entityId: '99999999-9999-4999-8999-999999999999',
};

describe('IFE-42 file attach target closure', () => {
  afterEach(() => jest.restoreAllMocks());

  it('IFE-42: no shipped role grant holds file.attach', () => {
    const holders = Object.entries(FILE_ISSUANCE_GRANTS)
      .filter(([, caps]) => caps.includes('file.attach'))
      .map(([role]) => role);
    expect(holders).toEqual([]);
  });

  it('IFE-42: with shipped grants, attaching a usable file to an unresolved foreign target is refused and leaves the file unattached', async () => {
    const prisma = fakePrisma();
    const store = new InMemoryObjectStore();
    const p = asPrisma(prisma);
    const service = new FileScanAttachService(p, store, scanner);
    const spy = grantCapabilities(['file.promote', 'file.scan']);
    const row = await seedQuarantined(prisma, store);
    await new FilePromotionService(p, store).promote(scope(), row.id as string);
    await service.scan(scope(), row.id as string);
    spy.mockRestore();
    expect(prisma.file_records.rows[0].lifecycle_state).toBe('USABLE');

    for (const roles of [['admin'], ['super_admin'], ['platform_admin']]) {
      await expect(
        service.attach(scope({ roles }), row.id as string, HOSTILE_TARGET),
      ).rejects.toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
    }
    expect(prisma.file_records.rows[0].attached_entity_id).toBeNull();
    expect(prisma.file_records.rows[0].attached_entity_type).toBeNull();
  });
});
