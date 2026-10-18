import { InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  assertImportJobResult,
  importAuditFromPayload,
} from './import-job-result';
import { nextRunAfter } from './job-backoff';
import { JobResultService } from './job-result.service';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';
import { QUEUE_NAMES } from './queue.constants';
import { assertReportDeliveryResult } from './report-delivery-result';
import { readBoundedText } from './processors/bounded-download.helper';

describe('queue durable-result edge contracts', () => {
  it('rejects absent import results, absent payloads, and unsupported entity types', () => {
    expect(() => assertImportJobResult(null)).toThrow(
      'Import processor returned no result',
    );
    expect(() => importAuditFromPayload([])).toThrow(
      'Completed import job has no durable payload',
    );
    expect(() =>
      importAuditFromPayload({
        entityType: 'guardians',
        result: { success: 0, failed: 0, errors: [] },
      }),
    ).toThrow('Completed import job has an invalid entity type');
  });

  it('uses the documented email and SMS retry schedules', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    expect(nextRunAfter(QUEUE_NAMES.EMAIL, 3).getTime()).toBe(1_008_000);
    expect(nextRunAfter(QUEUE_NAMES.SMS, 9).getTime()).toBe(1_005_000);
    jest.restoreAllMocks();
  });

  it('rejects a structurally incomplete report delivery result', () => {
    expect(() =>
      assertReportDeliveryResult({ count: 1, urls: [], files: [] }),
    ).toThrow(InternalServerErrorException);
  });

  it('fails a persisted report job that lost its class authorization scope', async () => {
    const prisma = {
      job_queue: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: 'completed',
          payload: null,
          last_error: null,
        }),
      },
    } as unknown as PrismaService;
    await expect(
      new JobResultService(prisma).getReportResult(
        'job-1',
        'tenant-1',
        'user-1',
        [],
      ),
    ).rejects.toThrow('missing its class authorization scope');
  });

  it('ignores an empty stream chunk without treating the download as complete', async () => {
    const read = jest
      .fn()
      .mockResolvedValueOnce({ done: false })
      .mockResolvedValueOnce({ done: true });
    const cancel = jest.fn();
    await expect(
      readBoundedText({
        headers: { get: jest.fn().mockReturnValue(null) },
        body: { getReader: () => ({ read, cancel }) },
      }),
    ).resolves.toBe('');
    expect(read).toHaveBeenCalledTimes(2);
    expect(cancel).not.toHaveBeenCalled();
  });
});

describe('provisioning cleanup fail-closed metadata', () => {
  function serviceFor(
    events: Array<{ id: string; tenant_id: string; metadata: unknown }>,
    options: {
      updateAuthError?: unknown;
      deleteAuthError?: unknown;
      resolvedCount?: number;
    } = {},
  ) {
    const tx = {
      students: { deleteMany: jest.fn() },
      staff: { deleteMany: jest.fn() },
      guardians: { deleteMany: jest.fn() },
      public_users: { deleteMany: jest.fn() },
      user_roles: { deleteMany: jest.fn() },
      profiles: { deleteMany: jest.fn() },
      security_audit_events: {
        updateMany: jest
          .fn()
          .mockResolvedValue({ count: options.resolvedCount ?? 1 }),
      },
    };
    const prisma = {
      security_audit_events: {
        findMany: jest.fn().mockResolvedValue(events),
        count: jest.fn().mockResolvedValue(events.length),
      },
      $transaction: jest.fn((run: (client: typeof tx) => Promise<unknown>) =>
        run(tx),
      ),
    };
    const client = {
      auth: {
        admin: {
          updateUserById: jest
            .fn()
            .mockResolvedValue({ error: options.updateAuthError ?? null }),
          deleteUser: jest
            .fn()
            .mockResolvedValue({ error: options.deleteAuthError ?? null }),
        },
      },
    };
    const supabase = { getClient: jest.fn().mockReturnValue(client) };
    return {
      service: new ProvisioningCleanupService(
        prisma as unknown as PrismaService,
        supabase as unknown as SupabaseService,
      ),
      prisma,
      client,
      tx,
    };
  }

  it('counts malformed cleanup metadata as failed instead of guessing', async () => {
    const { service } = serviceFor([
      { id: 'event-1', tenant_id: 'tenant-1', metadata: null },
      {
        id: 'event-2',
        tenant_id: 'tenant-1',
        metadata: { auth_user_id: 'user-1' },
      },
      {
        id: 'event-3',
        tenant_id: 'tenant-1',
        metadata: { auth_user_id: 'user-1', resources: ['unknown-resource'] },
      },
    ]);
    await expect(service.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 3,
      remaining: 3,
    });
  });

  it('treats a primitive auth failure as real and leaves the receipt unresolved', async () => {
    const { service } = serviceFor(
      [
        {
          id: 'event-1',
          tenant_id: 'tenant-1',
          metadata: { auth_user_id: 'user-1', resources: [] },
        },
      ],
      { updateAuthError: 'auth offline' },
    );
    await expect(service.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 1,
      remaining: 1,
    });
  });

  it('accepts an already-missing auth user but requires one receipt CAS update', async () => {
    const { service, client, tx } = serviceFor(
      [
        {
          id: 'event-1',
          tenant_id: 'tenant-1',
          metadata: { auth_user_id: 'user-1', resources: [] },
        },
      ],
      {
        deleteAuthError: { status: 404, message: 'User not found' },
        resolvedCount: 0,
      },
    );
    await expect(service.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 1,
      remaining: 1,
    });
    expect(client.auth.admin.deleteUser).toHaveBeenCalledWith('user-1');
    expect(tx.security_audit_events.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'event-1', resolved: false }),
      }),
    );
  });
});
