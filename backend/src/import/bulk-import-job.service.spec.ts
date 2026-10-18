import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BulkImportJobService } from './bulk-import-job.service';
import { BulkImportJobStore } from './bulk-import-job.store';
import type { BulkImportJobRecord } from './bulk-import.types';

const tenantId = '11111111-1111-4111-8111-111111111111';
const actorId = '22222222-2222-4222-8222-222222222222';
const organizationId = '33333333-3333-4333-8333-333333333333';
const scope = { tenantWide: false, organizationIds: [organizationId] };

function stored(): BulkImportJobRecord {
  return {
    id: '44444444-4444-4444-8444-444444444444',
    tenant_id: tenantId,
    organization_id: organizationId,
    created_by: actorId,
    entity_type: 'students',
    request_fingerprint: 'f'.repeat(64),
    file_name: 'students.csv',
    rows: [],
    status: 'pending',
    total_rows: 1,
    next_row: 0,
    processed_rows: 0,
    created_rows: 0,
    failed_rows: 0,
    errors: [],
    attempts: 0,
    max_attempts: 5,
    owner_token: null,
    current_row_started_at: null,
    cancel_requested_at: null,
    last_error: null,
    completed_at: null,
    created_at: new Date(),
    updated_at: new Date(),
  };
}

describe('BulkImportJobService', () => {
  const findOrganization = jest.fn();
  const findOrganizations = jest.fn();
  const findTenant = jest.fn();
  const findRoles = jest.fn();
  const createOrReplay = jest.fn();
  const replayExact = jest.fn();
  const owned = jest.fn();
  const errors = jest.fn();
  const cancel = jest.fn();
  const retry = jest.fn();
  const prisma = {
    organizations: { findFirst: findOrganization, findMany: findOrganizations },
    tenants: { findUnique: findTenant },
    user_roles: { findMany: findRoles },
  } as unknown as PrismaService;
  const store = {
    createOrReplay,
    replayExact,
    owned,
    errors,
    cancel,
    retry,
  } as unknown as BulkImportJobStore;
  const service = new BulkImportJobService(prisma, store);

  beforeEach(() => {
    jest.clearAllMocks();
    findOrganization.mockResolvedValue({ id: organizationId });
    findTenant.mockResolvedValue({ timezone: 'UTC' });
    findRoles.mockResolvedValue([
      { role: 'admin', organization_id: organizationId },
    ]);
    replayExact.mockResolvedValue(null);
    createOrReplay.mockResolvedValue(stored());
    owned.mockResolvedValue(stored());
    cancel.mockResolvedValue({ ...stored(), status: 'cancel_requested' });
    retry.mockResolvedValue(stored());
    errors.mockReturnValue({
      data: [],
      meta: { page: 2, limit: 25, total: 0, hasMore: false },
    });
  });

  it('persists normalized source rows and a server-scoped replay identity before effects', async () => {
    await service.create(
      {
        entityType: 'students',
        organizationId,
        idempotencyKey: 'upload-hash-123',
        fileName: 'students.csv',
        rows: [
          {
            full_name: 'Amina Yusuf',
            admission_number: 'STU-1',
            date_of_birth: '2012-01-01',
            gender: 'female',
          },
        ],
      },
      tenantId,
      actorId,
      scope,
    );

    expect(createOrReplay).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId,
        actorId,
        organizationId,
        idempotencyKey: expect.stringMatching(/^[a-f0-9]{64}$/),
        fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
        rows: [
          {
            sourceRow: 2,
            data: expect.objectContaining({ admission_number: 'STU-1' }),
          },
        ],
      }),
    );
  });

  it('fails before any tenant lookup when the route-authorizing row does not cover the school', async () => {
    await expect(
      service.validate(
        {
          entityType: 'students',
          organizationId,
          rows: [{}],
        },
        tenantId,
        actorId,
        { tenantWide: false, organizationIds: [] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findOrganization).not.toHaveBeenCalled();
  });

  it('bounds organization options inside the same-role-row scope', async () => {
    findOrganizations.mockResolvedValue([
      { id: organizationId, name: 'North' },
    ]);
    await service.organizations(tenantId, scope);
    expect(findOrganizations).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          id: { in: [organizationId] },
          is_active: true,
          NOT: { type: 'group' },
          schools: {
            is: { tenant_id: tenantId, is_active: true },
          },
        }),
        take: 101,
      }),
    );
  });

  it('requires the same active operational-school predicate during admission', async () => {
    await service.validate(
      {
        entityType: 'students',
        organizationId,
        rows: [
          {
            full_name: 'Amina Yusuf',
            admission_number: 'STU-1',
            date_of_birth: '2012-01-01',
            gender: 'female',
          },
        ],
      },
      tenantId,
      actorId,
      scope,
    );

    expect(findOrganization).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: organizationId,
        tenant_id: tenantId,
        is_active: true,
        NOT: { type: 'group' },
        schools: { is: { tenant_id: tenantId, is_active: true } },
      }),
      select: { id: true },
    });
  });

  it('replays the raw upload intent before tenant-calendar defaults are recomputed', async () => {
    replayExact.mockResolvedValue(stored());
    const request = {
      entityType: 'students' as const,
      organizationId,
      idempotencyKey: 'upload-hash-123',
      rows: [
        {
          full_name: 'Amina Yusuf',
          admission_number: 'STU-1',
          date_of_birth: '2012-01-01',
          gender: 'female',
        },
      ],
    };

    await expect(
      service.create(request, tenantId, actorId, scope),
    ).resolves.toMatchObject({ id: stored().id });

    expect(replayExact).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId,
        actorId,
        fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    );
    expect(findOrganization).not.toHaveBeenCalled();
    expect(findTenant).not.toHaveBeenCalled();
    expect(createOrReplay).not.toHaveBeenCalled();
  });

  it('rejects the complete oversized request before hashing or replay lookup', async () => {
    await expect(
      service.create(
        {
          entityType: 'students',
          organizationId,
          idempotencyKey: 'upload-hash-123',
          rows: [{ full_name: 'x'.repeat(2 * 1024 * 1024) }],
        },
        tenantId,
        actorId,
        scope,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(replayExact).not.toHaveBeenCalled();
    expect(findOrganization).not.toHaveBeenCalled();
  });

  it('returns actionable row validation errors without persisting a job', async () => {
    const attempt = service.create(
      {
        entityType: 'students',
        organizationId,
        idempotencyKey: 'invalid-upload',
        rows: [{}],
      },
      tenantId,
      actorId,
      scope,
    );
    await expect(attempt).rejects.toBeInstanceOf(BadRequestException);
    await expect(attempt).rejects.toMatchObject({
      response: expect.objectContaining({
        valid: false,
        invalidRows: 1,
        errors: expect.arrayContaining([expect.objectContaining({ row: 2 })]),
      }),
    });
    expect(createOrReplay).not.toHaveBeenCalled();
  });

  it.each(['get', 'errors', 'cancel', 'retry'] as const)(
    'rejects %s after same-actor school access is revoked',
    async (operation) => {
      const denied = { tenantWide: false, organizationIds: ['other-school'] };
      const attempt =
        operation === 'errors'
          ? service.errors(stored().id, tenantId, actorId, denied, 2, 25)
          : service[operation](stored().id, tenantId, actorId, denied);
      await expect(attempt).rejects.toBeInstanceOf(ForbiddenException);
      expect(owned).toHaveBeenCalledWith(stored().id, tenantId, actorId);
      expect(errors).not.toHaveBeenCalled();
      expect(cancel).not.toHaveBeenCalled();
      expect(retry).not.toHaveBeenCalled();
    },
  );

  it('returns durable job status and does not expose stored row payloads', async () => {
    owned.mockResolvedValue({
      ...stored(),
      rows: [{ private: 'student-data' }],
      status: 'reconciliation_required',
    });
    const view = await service.get(stored().id, tenantId, actorId, scope);
    expect(view).toMatchObject({
      status: 'reconciliation_required',
      canRetry: true,
      canCancel: false,
    });
    expect(view).not.toHaveProperty('rows');
    expect(view).not.toHaveProperty('request_fingerprint');
  });

  it('pages errors only after resolving the owned job and current school authority', async () => {
    const response = await service.errors(
      stored().id,
      tenantId,
      actorId,
      scope,
      2,
      25,
    );
    expect(owned).toHaveBeenCalledWith(stored().id, tenantId, actorId);
    expect(errors).toHaveBeenCalledWith(
      expect.objectContaining({ id: stored().id }),
      2,
      25,
    );
    expect(response).toEqual({
      data: [],
      meta: { page: 2, limit: 25, total: 0, hasMore: false },
    });
  });

  it('reports cancellation requested rather than claiming an in-flight job is cancelled', async () => {
    const response = await service.cancel(
      stored().id,
      tenantId,
      actorId,
      scope,
    );
    expect(response.status).toBe('cancel_requested');
    expect(cancel).toHaveBeenCalledWith(
      expect.objectContaining({ id: stored().id }),
    );
  });

  it('returns the durable retry result without restarting row effects in the request', async () => {
    const response = await service.retry(stored().id, tenantId, actorId, scope);
    expect(response).toMatchObject({ status: 'pending', processedRows: 0 });
    expect(retry).toHaveBeenCalledWith(
      expect.objectContaining({ id: stored().id }),
    );
    expect(createOrReplay).not.toHaveBeenCalled();
  });

  it('preserves organization truncation for a tenant-wide actor', async () => {
    findOrganizations.mockResolvedValue(
      Array.from({ length: 101 }, (_, index) => ({
        id: `school-${index}`,
        name: `School ${index}`,
      })),
    );
    const response = await service.organizations(tenantId, {
      tenantWide: true,
      organizationIds: [],
    });
    expect(response.organizations).toHaveLength(100);
    expect(response.hasMore).toBe(true);
    expect(findOrganizations.mock.calls[0][0].where).not.toHaveProperty('id');
    expect(findOrganizations.mock.calls[0][0].where.tenant_id).toBe(tenantId);
  });
});
