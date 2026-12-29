import { Test, TestingModule } from '@nestjs/testing';
import { SettingsDataPrivacyService } from './settings-data-privacy.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SettingsDataPrivacyService', () => {
  let service: SettingsDataPrivacyService;

  const prisma = {
    privacy_legal_holds: { findFirst: jest.fn().mockResolvedValue(null) },
    system_settings: { upsert: jest.fn().mockResolvedValue({ id: 'ss-1' }) },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'al-1' }) },
    // The deletion request + its compliance audit row commit atomically; the
    // tx client IS this mock, so per-model assertions below hold.
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsDataPrivacyService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(SettingsDataPrivacyService);
    prisma.$transaction.mockImplementation((cb) => cb(prisma));
  });

  afterEach(() => jest.clearAllMocks());

  it('records a pending deletion request scoped to the JWT tenant', async () => {
    const out = await service.requestDataDeletion('t-1', 'u-1', {
      reason: 'leaving',
      categories: ['students'],
    });

    expect(out).toEqual({
      id: 'ss-1',
      status: 'pending',
      requested_at: expect.any(String),
    });

    const upsertArg = prisma.system_settings.upsert.mock.calls[0][0];
    expect(upsertArg.where.tenant_id_category_key).toEqual({
      tenant_id: 't-1',
      category: 'data_privacy',
      key: 'deletion_request',
    });
    expect(upsertArg.create.value).toMatchObject({
      status: 'pending',
      requested_by: 'u-1',
      reason: 'leaving',
      categories: ['students'],
    });
  });

  it('writes an audit-log entry for the deletion request', async () => {
    await service.requestDataDeletion('t-9', 'u-9', {});

    const auditArg = prisma.audit_logs.create.mock.calls[0][0];
    expect(auditArg.data).toMatchObject({
      tenant_id: 't-9',
      user_id: 'u-9',
      action: 'data_deletion_requested',
      resource_type: 'tenant',
      resource_id: 't-9',
      status: 'pending',
    });
  });

  it('commits the request row and its audit entry in one transaction (R61)', async () => {
    // Run separately, an audit-insert failure would leave a persisted pending
    // erasure request with no compliance trail. Both must be one atomic unit.
    await service.requestDataDeletion('t-3', 'u-3', {});
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('defaults reason/categories when omitted', async () => {
    await service.requestDataDeletion('t-2', undefined, {});
    const upsertArg = prisma.system_settings.upsert.mock.calls[0][0];
    expect(upsertArg.create.value).toMatchObject({
      reason: null,
      categories: [],
      requested_by: null,
    });
  });
});
