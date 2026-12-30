/**
 * C05 attack tests for the legacy files-management routes (DELETE and GET
 * /files/:id). Prisma runs as service_role and bypasses RLS, so the fake
 * APPLIES the real `where` the backend sends: a dropped tenant or school
 * predicate reaches another scope's row.
 *
 * - AZ-012: a school-A admin must not soft-delete a sibling-school, a
 *   tenant-wide or another tenant's `file_records` row.
 * - IFE-45: the legacy GET read must answer the same not-found for a foreign,
 *   quarantined or purged object and still read an in-scope USABLE one.
 */

import { Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  A1,
  A2,
  B1,
  TENANT_A,
  TENANT_B,
  USER_A1,
  fakePrisma,
  Row,
} from '../common/tenancy/g6-3-fake-prisma.spec-helper';
import { softDeleteFileRecord } from './files-storage-gc.helper';

import { FilesReadService } from './usage/files-read.service';
import { FILE_STATE } from './usage/files-use-states';

const logger = new Logger('az-012-spec');
const client = { storage: { from: () => ({ remove: jest.fn() }) } };

function fileRow(id: string, tenant: string, org: string | null): Row {
  return { id, tenant_id: tenant, organization_id: org, deleted_at: null };
}

function seed(): Record<string, Row[]> {
  return {
    user_roles: [
      {
        user_id: USER_A1,
        tenant_id: TENANT_A,
        role: 'admin',
        organization_id: A1,
      },
      // A non-admin row in the sibling school must not donate delete authority.
      {
        user_id: USER_A1,
        tenant_id: TENANT_A,
        role: 'student',
        organization_id: A2,
      },
    ],
    file_records: [
      fileRow('own-a1', TENANT_A, A1),
      fileRow('sibling-a2', TENANT_A, A2),
      fileRow('tenant-wide', TENANT_A, null),
      fileRow('other-tenant', TENANT_B, B1),
    ],
  };
}

async function softDelete(
  tables: Record<string, Row[]>,
  fileId: string,
  tenantId = TENANT_A,
) {
  // The fake applies the real `where`, so a dropped predicate reaches the row.
  const { prisma } = fakePrisma(tables);
  return softDeleteFileRecord({
    prisma,
    client,
    logger,
    bucket: 'files',
    fileId,
    tenantId,
    userId: USER_A1,
  });
}

describe('AZ-012 legacy file soft-delete is school scoped', () => {
  it.each(['sibling-a2', 'tenant-wide', 'other-tenant'])(
    'AZ-012: school-A1 admin cannot soft-delete %s; uniform not-found, nothing changes',
    async (fileId) => {
      const tables = seed();
      await expect(softDelete(tables, fileId)).rejects.toMatchObject({
        code: ErrorCode.FILE_NOT_FOUND,
      });
      for (const row of tables.file_records) expect(row.deleted_at).toBeNull();
    },
  );

  it('AZ-012: school-A1 admin still soft-deletes an own-school file', async () => {
    const tables = seed();
    await softDelete(tables, 'own-a1');
    const byId = Object.fromEntries(
      tables.file_records.map((r) => [r.id, r.deleted_at]),
    );
    expect(byId['own-a1']).toBeInstanceOf(Date);
    expect(byId['sibling-a2']).toBeNull();
    expect(byId['tenant-wide']).toBeNull();
    expect(byId['other-tenant']).toBeNull();
  });

  it('AZ-012: a tenant-wide admin may soft-delete tenant-wide and any-school files', async () => {
    const tables = seed();
    tables.user_roles = [
      {
        user_id: USER_A1,
        tenant_id: TENANT_A,
        role: 'admin',
        organization_id: null,
      },
    ];
    await softDelete(tables, 'tenant-wide');
    await softDelete(tables, 'sibling-a2');
    const deleted = tables.file_records.filter((r) => r.deleted_at !== null);
    expect(deleted.map((r) => r.id).sort()).toEqual([
      'sibling-a2',
      'tenant-wide',
    ]);
  });

  it('AZ-012: a caller with no delete-authorizing role row gets not-found, nothing changes', async () => {
    const tables = seed();
    tables.user_roles = [
      {
        user_id: USER_A1,
        tenant_id: TENANT_A,
        role: 'teacher',
        organization_id: A1,
      },
    ];
    await expect(softDelete(tables, 'own-a1')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_FOUND,
    });
    for (const row of tables.file_records) expect(row.deleted_at).toBeNull();
  });

  it('AZ-012: an already-deleted own-school file answers not-found', async () => {
    const tables = seed();
    const stamp = new Date('2026-01-01T00:00:00Z');
    tables.file_records[0].deleted_at = stamp;
    await expect(softDelete(tables, 'own-a1')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_FOUND,
    });
    expect(tables.file_records[0].deleted_at).toBe(stamp);
  });
});

describe('IFE-45 legacy GET /files/:id read is scoped and lifecycle-gated', () => {
  function objectRow(
    id: string,
    tenant: string,
    org: string,
    state: string,
  ): Row {
    return {
      id,
      tenant_id: tenant,
      organization_id: org,
      state,
      server_path: `${tenant}/${org}/report_card/${id}`,
      purpose: 'report_card',
      bytes: BigInt(10),
      checksum: 'c'.repeat(64),
      content_type: 'application/pdf',
      legal_hold: false,
      created_by: USER_A1,
    };
  }
  function linkRow(id: string, tenant: string, org: string): Row {
    return {
      object_id: id,
      tenant_id: tenant,
      organization_id: org,
      revoked_at: null,
      record_type: 'student_report',
      record_id: `rec-${id}`,
      purpose: 'report_card',
    };
  }

  function setup() {
    const objects = [
      objectRow('ready-a1', TENANT_A, A1, FILE_STATE.USABLE),
      objectRow('ready-a2', TENANT_A, A2, FILE_STATE.USABLE),
      objectRow('ready-b1', TENANT_B, B1, FILE_STATE.USABLE),
      objectRow('quarantined-a1', TENANT_A, A1, FILE_STATE.QUARANTINED),
      objectRow('purged-a1', TENANT_A, A1, FILE_STATE.PURGED),
      objectRow('expired-a1', TENANT_A, A1, FILE_STATE.EXPIRED),
    ];
    const { prisma } = fakePrisma({
      user_roles: [
        {
          user_id: USER_A1,
          tenant_id: TENANT_A,
          role: 'admin',
          organization_id: A1,
        },
      ],
      file_objects: objects,
      file_attachments: objects.map((o) =>
        linkRow(String(o.id), String(o.tenant_id), String(o.organization_id)),
      ),
    });
    // The grant source is permissive on purpose: only the row scope and the
    // lifecycle predicate may stand between the caller and a foreign object.
    const holds = jest.fn().mockResolvedValue(true);
    const storage = {
      sign: jest.fn().mockResolvedValue('https://provider/signed'),
      readRange: jest.fn(),
    };
    const readService = new FilesReadService(
      prisma,
      { attach: false, read: true, cleanup: false },
      { holds },
      [
        {
          recordType: 'student_report',
          purposes: ['report_card'],
          resolve: jest.fn().mockResolvedValue({ live: true }),
        },
      ],
      () => 'CAPABILITY',
      storage,
    );
    const getFile = (id: string) =>
      readService.envelope(
        id,
        { variant: 'original' },
        {
          tenantId: TENANT_A,
          userId: USER_A1,
        },
      );
    return { getFile, storage };
  }

  it.each([
    'ready-a2',
    'ready-b1',
    'quarantined-a1',
    'purged-a1',
    'expired-a1',
    'missing-id',
  ])(
    'IFE-45: %s answers the uniform FILE_NOT_FOUND and signs nothing',
    async (id) => {
      const { getFile, storage } = setup();
      await expect(getFile(id)).rejects.toMatchObject({
        code: ErrorCode.FILE_NOT_FOUND,
      });
      expect(storage.sign).not.toHaveBeenCalled();
    },
  );

  it('IFE-45: an in-scope USABLE linked file still reads', async () => {
    const { getFile, storage } = setup();
    const envelope = await getFile('ready-a1');
    expect(envelope).toMatchObject({ mode: 'CAPABILITY' });
    expect(storage.sign).toHaveBeenCalledWith(
      `${TENANT_A}/${A1}/report_card/ready-a1`,
      expect.any(Number),
    );
  });
});
