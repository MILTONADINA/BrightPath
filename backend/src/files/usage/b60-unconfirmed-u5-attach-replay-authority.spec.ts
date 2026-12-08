import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FILES_USE_PROFILE_OWNER_FILE_001,
  type FilesUseOperationProfile,
} from '../../common/capabilities/durable-process-files-use.capabilities';
import { FilesAttachService } from './files-attach.service';
import { type AttachmentRow } from './files-attach.helper';
import { type FileRecordResolver } from './files-use-policy';
import { type DurableProcessAttachFileDto } from './dto/files-use-attach.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const OBJECT = '44444444-4444-4444-8444-444444444444';
const RECORD = '55555555-5555-4555-8555-555555555555';
const caller = { tenantId: TENANT, userId: USER };
const dto: DurableProcessAttachFileDto = {
  record_ref: { type: 'admission_application', id: RECORD },
  purpose: 'identity_document',
  intent_id: '66666666-6666-4666-8666-666666666666',
};

// Explicitly synthetic enabled profile: no shipped release is enabled here.
async function setup(
  profile: FilesUseOperationProfile = {
    attach: true,
    read: false,
    cleanup: false,
  },
) {
  let prior: AttachmentRow | null = null;
  let granted = true;
  let live = true;
  const holds = jest.fn(() => Promise.resolve(granted));
  const resolve = jest.fn(() => Promise.resolve({ live }));
  const resolver: FileRecordResolver = {
    recordType: 'admission_application',
    purposes: ['identity_document'],
    resolve,
  };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ state: 'USABLE' }]),
    file_attachments: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(() => {
        prior = {
          id: 'u5-attachment',
          object_id: OBJECT,
          record_type: dto.record_ref.type,
          record_id: RECORD,
          purpose: dto.purpose,
          revoked_at: null,
          created_at: new Date(0),
        };
        return Promise.resolve(prior);
      }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const db = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: ORG }]),
    },
    file_objects: {
      findFirst: jest.fn().mockResolvedValue({
        id: OBJECT,
        tenant_id: TENANT,
        organization_id: ORG,
        created_by: USER,
        state: 'USABLE',
        purpose: dto.purpose,
      }),
    },
    file_attachments: {
      findFirst: jest.fn(
        ({
          where,
        }: {
          where: {
            intent_id: string;
            created_by: string;
            tenant_id: string;
            organization_id: string;
          };
        }) =>
          Promise.resolve(
            where.intent_id === dto.intent_id &&
              where.created_by === USER &&
              where.tenant_id === TENANT &&
              where.organization_id === ORG
              ? prior
              : null,
          ),
      ),
    },
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  };
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: db }],
  }).compile();
  const service = new FilesAttachService(
    module.get(PrismaService),
    profile,
    { holds },
    [resolver],
  );
  return {
    module,
    service,
    db,
    tx,
    holds,
    resolve,
    revokeGrant: () => {
      granted = false;
    },
    revokeRecord: () => {
      live = false;
    },
  };
}

describe('U5 file-attach replay requires current record authority', () => {
  it.each(['grant', 'record'])(
    'U5 refuses a stored intent after %s authority is lost',
    async (loss) => {
      const t = await setup();
      try {
        await expect(
          t.service.attach(OBJECT, dto, caller),
        ).resolves.toMatchObject({
          id: 'u5-attachment',
          replayed: false,
        });
        expect(t.holds).toHaveBeenCalledTimes(1);
        expect(t.resolve).toHaveBeenCalledTimes(1);
        if (loss === 'grant') t.revokeGrant();
        else t.revokeRecord();
        // Prove this exact caller/object is already denied for a fresh intent.
        await expect(
          t.service.attach(
            OBJECT,
            {
              ...dto,
              intent_id: '77777777-7777-4777-8777-777777777777',
            },
            caller,
          ),
        ).rejects.toMatchObject({ code: ErrorCode.FILE_RECORD_NOT_FOUND });
        await expect(
          t.service.attach(OBJECT, dto, caller),
        ).rejects.toMatchObject({
          code: ErrorCode.FILE_RECORD_NOT_FOUND,
        });
        expect(t.tx.file_attachments.create).toHaveBeenCalledTimes(1);
      } finally {
        await t.module.close();
      }
    },
  );

  it('control: unchanged authority replays without another write', async () => {
    const t = await setup();
    try {
      await t.service.attach(OBJECT, dto, caller);
      await expect(
        t.service.attach(OBJECT, dto, caller),
      ).resolves.toMatchObject({
        id: 'u5-attachment',
        replayed: true,
      });
      expect(t.tx.file_attachments.create).toHaveBeenCalledTimes(1);
    } finally {
      await t.module.close();
    }
  });

  it('control: shipped disabled profile refuses before object or replay reads', async () => {
    const t = await setup(FILES_USE_PROFILE_OWNER_FILE_001);
    try {
      await expect(t.service.attach(OBJECT, dto, caller)).rejects.toMatchObject(
        {
          code: ErrorCode.RELEASE_OPERATION_DISABLED,
        },
      );
      expect(t.db.file_objects.findFirst).not.toHaveBeenCalled();
      expect(t.db.file_attachments.findFirst).not.toHaveBeenCalled();
    } finally {
      await t.module.close();
    }
  });
});
