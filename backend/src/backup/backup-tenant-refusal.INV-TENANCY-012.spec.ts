import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { RestoreBackupDto } from './dto/restore-backup.dto';
import { reconcileAfterRestore } from './backup-effect-reconciliation.helper';
import { BackupExportService } from './backup-export.service';
import { buildRestoreRow } from './backup-restore-allowlist';
import { assertRestoreFksInTenant } from './backup-restore-fk-guard';
import {
  assertBackupNamesCaller,
  assertNoCascadeWipe,
} from './backup-restore-guard.helper';
import { lockRestoreParents } from './backup-restore-lock.helper';
import { reconcileRestoredEffects } from './backup-restore-reconcile.helper';
import { BackupRestoreService } from './backup-restore.service';
import { BackupService } from './backup.service';

/**
 * INV-TENANCY-012: the backend connects as a role that bypasses row security
 * and the ORM drops an `undefined` tenant from a filter, so every exported
 * backup entry point that takes a tenant must refuse a missing one itself,
 * before any database call.
 *
 * The missing values are passed through Reflect.apply: the signatures stay
 * `string`, and this is the untyped caller the refusal exists for.
 */
const MISSING = [undefined, null, ''];

/** Every database call of any shape is recorded in `calls`. */
const calls: string[] = [];

const ANSWERS = new Map<string, unknown>([
  ['count', 0],
  ['findMany', []],
  ['deleteMany', { count: 0 }],
  ['createMany', { count: 0 }],
]);

const delegate = (model: string): object =>
  new Proxy(
    {},
    {
      get: (_target, method) => () => {
        calls.push(`${model}.${String(method)}`);
        return Promise.resolve(ANSWERS.get(String(method)));
      },
    },
  );

const database: object = new Proxy(
  {},
  {
    get: (_target, prop) => {
      if (prop === 'then') return undefined;
      if (prop === '$transaction') {
        return (work: (tx: object) => unknown) => {
          calls.push('$transaction');
          return work(database);
        };
      }
      if (prop === '$queryRaw') {
        return () => {
          calls.push('$queryRaw');
          return Promise.resolve([{ count: BigInt(0) }]);
        };
      }
      return delegate(String(prop));
    },
  },
);

/** A collaborator of the facade: reaching it at all is recorded. */
const collaborator = (name: string): object =>
  new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === 'then') return undefined;
        return () => {
          calls.push(`${name}.${String(prop)}`);
          return Promise.resolve({});
        };
      },
    },
  );

async function services() {
  const module = await Test.createTestingModule({
    providers: [
      BackupRestoreService,
      BackupExportService,
      { provide: PrismaService, useValue: database },
    ],
  }).compile();
  return {
    restore: module.get(BackupRestoreService),
    exporter: module.get(BackupExportService),
  };
}

/** The facade alone, so its own refusal is proved, not its collaborators'. */
async function facade() {
  const module = await Test.createTestingModule({
    providers: [
      BackupService,
      { provide: PrismaService, useValue: database },
      { provide: BackupRestoreService, useValue: collaborator('restore') },
      { provide: BackupExportService, useValue: collaborator('export') },
    ],
  }).compile();
  return module.get(BackupService);
}

const TENANT = 'aaaaaaaa-1111-4111-8111-111111111111';
const OTHER = 'bbbbbbbb-2222-4222-8222-222222222222';

/** A payload that would really delete and re-create if it were accepted. */
const backupNaming = (tenantId: string | null | undefined) => ({
  exportedAt: new Date().toISOString(),
  tenantId,
  tables: { subjects: [{ id: 's-1', name: 'Math' }] },
  metadata: { version: '1.0.0', tableCount: 1, totalRecords: 1 },
});

const dtoFor = (tenantId: string) =>
  plainToInstance(RestoreBackupDto, {
    ...backupNaming(tenantId),
    confirmation: 'RESTORE_TENANT_DATA',
  });

const MISMATCH = new BadRequestException(
  'Backup tenant ID does not match the current tenant. Cross-tenant restore is not allowed.',
);

const lookup = {
  findByIdempotencyKeys: () => {
    calls.push('provider.findByIdempotencyKeys');
    return Promise.resolve(null);
  },
};

async function expectRefused(call: () => unknown): Promise<void> {
  const error: unknown = await Promise.resolve()
    .then(call)
    .then(
      () => null,
      (reason: unknown) => reason,
    );
  expect(calls).toEqual([]);
  expect(error).toBeInstanceOf(ForbiddenException);
  expect(error).toMatchObject({ message: 'Tenant context required' });
}

type Entry = [string, (tenant: unknown) => Promise<unknown>];

const ENTRIES: Entry[] = [
  [
    'BackupExportService.exportData',
    async (tenant) => {
      const { exporter } = await services();
      return Reflect.apply(exporter.exportData.bind(exporter), null, [tenant]);
    },
  ],
  [
    'BackupExportService.getLastBackup',
    async (tenant) => {
      const { exporter } = await services();
      return Reflect.apply(exporter.getLastBackup.bind(exporter), null, [
        tenant,
      ]);
    },
  ],
  [
    'BackupService.getStatus',
    async (tenant) => {
      const service = await facade();
      return Reflect.apply(service.getStatus.bind(service), null, [tenant]);
    },
  ],
  [
    'BackupService.exportData',
    async (tenant) => {
      const service = await facade();
      return Reflect.apply(service.exportData.bind(service), null, [tenant]);
    },
  ],
  [
    'BackupService.restoreData',
    async (tenant) => {
      const service = await facade();
      return Reflect.apply(service.restoreData.bind(service), null, [
        tenant,
        backupNaming(TENANT),
      ]);
    },
  ],
  [
    'assertBackupNamesCaller',
    async (tenant) =>
      Reflect.apply(assertBackupNamesCaller, null, [TENANT, tenant]),
  ],
  [
    'lockRestoreParents',
    async (tenant) =>
      Reflect.apply(lockRestoreParents, null, [database, tenant, ['subjects']]),
  ],
  [
    'assertNoCascadeWipe',
    async (tenant) =>
      Reflect.apply(assertNoCascadeWipe, null, [
        database,
        tenant,
        ['subjects'],
        new Set<string>(),
      ]),
  ],
  [
    'assertRestoreFksInTenant',
    async (tenant) =>
      Reflect.apply(assertRestoreFksInTenant, null, [
        database,
        'departments',
        [{ organization_id: 'org-1' }],
        tenant,
      ]),
  ],
  [
    'buildRestoreRow',
    async (tenant) =>
      Reflect.apply(buildRestoreRow, null, [
        'subjects',
        { name: 'Math' },
        tenant,
      ]),
  ],
  [
    'reconcileRestoredEffects',
    async (tenant) =>
      Reflect.apply(reconcileRestoredEffects, null, [
        database,
        lookup,
        tenant,
        new Date().toISOString(),
      ]),
  ],
  [
    'reconcileAfterRestore',
    async (tenant) =>
      Reflect.apply(reconcileAfterRestore, null, [
        tenant,
        new Date(0),
        [
          {
            operationId: 'finance.payment',
            idempotencyKey: 'k-1',
            committedAt: new Date(1000),
            localState: 'COMMITTED',
          },
        ],
        lookup,
      ]),
  ],
];

beforeEach(() => {
  calls.length = 0;
});

describe('AC1 BackupRestoreService.restoreData (INV-TENANCY-012)', () => {
  it.each(MISSING)(
    'refuses tenant %p before any database call',
    async (tenant) => {
      const { restore } = await services();
      await expectRefused(() =>
        Reflect.apply(restore.restoreData.bind(restore), null, [
          tenant,
          backupNaming(TENANT),
        ]),
      );
    },
  );

  it('the same payload with a tenant does reach the recorded database', async () => {
    const { restore } = await services();
    await Reflect.apply(restore.restoreData.bind(restore), null, [
      TENANT,
      backupNaming(TENANT),
    ]);
    expect(calls).toEqual(
      expect.arrayContaining(['$transaction', 'subjects.deleteMany']),
    );
  });
});

describe.each(ENTRIES)('AC2 %s (INV-TENANCY-012)', (_name, invoke) => {
  it.each(MISSING)(
    'refuses tenant %p before any database call',
    async (tenant) => {
      await expectRefused(() => invoke(tenant));
    },
  );
});

/** features/feature-81, "Tenant restore scope": another tenant is refused. */
describe('AC3 cross-tenant restore', () => {
  const restoreNaming = async (claimed: string | null | undefined) => {
    const { restore } = await services();
    return Reflect.apply(restore.restoreData.bind(restore), null, [
      TENANT,
      backupNaming(claimed),
    ]);
  };

  it.each([
    ['another tenant', OTHER],
    ['another tenant in upper case', OTHER.toUpperCase()],
    ['an empty string', ''],
    ['only spaces', '   '],
    ['null', null],
    ['undefined', undefined],
  ])(
    'refuses a payload naming %s before any database call',
    async (_name, claimed) => {
      await expect(restoreNaming(claimed)).rejects.toThrow(MISMATCH);
      expect(calls).toEqual([]);
    },
  );

  it('refuses a payload with no tenantId field through the facade', async () => {
    const module = await Test.createTestingModule({
      providers: [
        BackupService,
        BackupRestoreService,
        BackupExportService,
        { provide: PrismaService, useValue: database },
      ],
    }).compile();
    const service = module.get(BackupService);
    const { exportedAt, tables, metadata } = backupNaming(TENANT);

    await expect(
      Reflect.apply(service.restoreData.bind(service), null, [
        TENANT,
        { exportedAt, tables, metadata },
      ]),
    ).rejects.toThrow(MISMATCH);
    expect(calls).toEqual([]);
  });

  it('accepts the caller tenant written in upper case (same UUID)', async () => {
    await expect(restoreNaming(TENANT.toUpperCase())).resolves.toMatchObject({
      success: true,
    });
  });

  it.each(['', '   ', 'tenant-1'])(
    'the request DTO rejects tenant id %p',
    async (claimed) => {
      const errors = await validate(dtoFor(claimed));
      expect(errors.map((error) => error.property)).toEqual(['tenantId']);
    },
  );

  it('the request DTO accepts a UUID tenant id', async () => {
    await expect(validate(dtoFor(TENANT))).resolves.toEqual([]);
  });

  it.each([
    ['departments', 'school_id'],
    ['departments', 'organization_id'],
    ['departments', 'head_of_department_id'],
    ['terms', 'academic_year_id'],
  ])('refuses an empty or blank %s.%s in a row', async (table, column) => {
    for (const value of ['', '   ']) {
      await expect(
        Reflect.apply(assertRestoreFksInTenant, null, [
          database,
          table,
          [{ [column]: value }],
          TENANT,
        ]),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(calls).toEqual([]);
  });
});
