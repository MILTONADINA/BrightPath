import { Test, type TestingModule } from '@nestjs/testing';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Prisma } from '@prisma/client';
import { defer, lastValueFrom } from 'rxjs';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { ErrorCode } from '../common/errors/error-codes';
import {
  gateOperation,
  indexCatalogue,
} from '../common/release-operation-catalogue.helper';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionDraftController } from '../timetable/timetable-version-draft.controller';
import { TimetableVersionDraftService } from '../timetable/timetable-version-draft.service';
import type { TimetableVersionSaveEntriesDto } from '../timetable/dto/timetable-version.dto';
import {
  ACTOR,
  DRAFT,
  DRAFT_ROW,
  INTENT,
  makePrisma,
  POLICY,
  SCOPE,
  TENANT,
} from '../timetable/timetable-version.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

const BINDING = 'PUT /api/v1/timetables/drafts/:id/entries';

describe('versioned timetable catalogue replay evidence', () => {
  let module: TestingModule;
  const prisma = makePrisma();
  let row = { ...DRAFT_ROW };

  beforeEach(async () => {
    jest.clearAllMocks();
    row = { ...DRAFT_ROW };
    prisma.timetable_versions.findFirst.mockImplementation(() =>
      Promise.resolve({ ...row }),
    );
    prisma.timetable_versions.updateMany.mockImplementation(
      ({ where, data }: Prisma.timetable_versionsUpdateManyArgs) => {
        if (where?.revision !== row.revision) {
          return Promise.resolve({ count: 0 });
        }
        if (typeof data.revision === 'object' && data.revision.increment) {
          row.revision += data.revision.increment;
        }
        if (typeof data.slot_count === 'number')
          row.slot_count = data.slot_count;
        return Promise.resolve({ count: 1 });
      },
    );
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue(null);
    prisma.timetable_version_slots.deleteMany.mockResolvedValue({ count: 0 });
    prisma.timetable_version_slots.createMany.mockResolvedValue({ count: 0 });
    prisma.$queryRaw.mockResolvedValue([{ report: [] }]);
    module = await Test.createTestingModule({
      providers: [
        TimetableVersionDraftService,
        IdempotencyInterceptor,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
  });

  afterEach(async () => {
    await module?.close();
  });

  it('NOT_PROVEN (save_entries replay of a committed intent returns VERSION_CONFLICT)', async () => {
    const service = module.get(TimetableVersionDraftService);
    const interceptor = module.get(IdempotencyInterceptor);
    const dto: TimetableVersionSaveEntriesDto = {
      intent_id: INTENT,
      base_revision: 1,
      mode: 'replace',
      slots: [],
    };
    const request = {
      method: 'PUT',
      headers: {},
      user: { sub: ACTOR, tenant_id: TENANT },
      organizationScope: SCOPE,
      body: dto,
      params: { id: DRAFT },
    };
    const context = new ExecutionContextHost(
      [request],
      TimetableVersionDraftController,
      TimetableVersionDraftController.prototype.save,
    );
    const save = () =>
      lastValueFrom(
        interceptor.intercept(context, {
          handle: () =>
            defer(() => service.saveEntries(ACTOR, TENANT, SCOPE, DRAFT, dto)),
        }),
      );
    expect(request.headers).toEqual({});
    const committed = await save();
    expect(committed).toMatchObject({ id: DRAFT, revision: 2 });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    await expect(save()).rejects.toMatchObject({
      code: ErrorCode.TIMETABLE_VERSION_CONFLICT,
    });
    expect(row.revision).toBe(2);
    expect(prisma.timetable_version_slots.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.timetable_version_slots.createMany).toHaveBeenCalledTimes(1);
    process.stdout.write(
      `REPLAY PROBE: intent=${INTENT} committed revision=${row.revision}; retry=${ErrorCode.TIMETABLE_VERSION_CONFLICT}; no Idempotency-Key header\n`,
    );
    expect(
      RELEASE_CATALOGUE_ENTRIES.map((entry) => entry.binding),
    ).not.toContain(BINDING);
    expect(
      gateOperation({
        binding: BINDING,
        catalogue: indexCatalogue(RELEASE_CATALOGUE_ENTRIES),
        admitted: new Set(['timetable.draft.save_entries']),
      }),
    ).toEqual({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
    });
  });
});
