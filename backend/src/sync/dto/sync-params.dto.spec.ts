import { getMetadataStorage } from 'class-validator';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { DomainException } from '../../common/errors/domain.exception';
import { readArguments } from '../../common/validation/g36-release-route-census.spec-helper';
import { ALLOWED_SYNC_TABLES } from '../sync-helper.service';
import { NativeOfflineJourneysController } from '../native-offline-journeys.controller';
import { SyncConflictReadController } from '../sync-conflict-read.controller';
import { SyncDatasetPreloadController } from '../sync-dataset-preload.controller';
import { SyncOfflineController } from '../sync-offline.controller';
import { SyncOperationController } from '../sync-operation.controller';
import { SyncRecordController } from '../sync-record.controller';
import { SyncRepairAdvisoryController } from '../sync-repair-advisory.controller';
import { SyncRetainedReportController } from '../sync-retained-report.controller';
import { SyncController } from '../sync.controller';
import { TypedOperationIntakeController } from '../typed-operation-intake.controller';
import {
  CONFLICT_READABLE_TABLES,
  SyncConflictRowParamsDto,
  SyncRowParamsDto,
  SyncTableParamsDto,
} from './sync-params.dto';

/**
 * PREFLIGHT G3.6: the keyed sync `:table`/`:id` path params are refused at the
 * boundary by the one global pipe, and no sync controller reads a path param
 * the pipe cannot validate.
 */
type Dto = new () => object;
const pipe = new BrightPathValidationPipe();
const ROW_ID = '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d';
const HOSTILE_TABLES = [
  'users',
  'clinic_visits',
  'grades; DROP TABLE grades',
  '../attendance_records',
  'ATTENDANCE_RECORDS',
  '__proto__',
  '',
];
const HOSTILE_IDS = ['not-a-uuid', "1' OR '1'='1", `${ROW_ID}/../x`, ''];

async function refusal(
  dto: Dto,
  value: Record<string, unknown>,
): Promise<string[]> {
  try {
    await pipe.transform(value, { type: 'param', metatype: dto });
    return [];
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    const fields = ((error as DomainException).details?.fields ?? []) as {
      path: string;
    }[];
    return fields.map((f) => f.path).sort();
  }
}

const SYNC_CONTROLLERS = [
  NativeOfflineJourneysController,
  SyncConflictReadController,
  SyncDatasetPreloadController,
  SyncOfflineController,
  SyncOperationController,
  SyncRecordController,
  SyncRepairAdvisoryController,
  SyncRetainedReportController,
  SyncController,
  TypedOperationIntakeController,
];

describe('G3.6 keyed sync path params', () => {
  it('admits exactly the closed table lists the services enforce, with a UUID row id', async () => {
    for (const table of ALLOWED_SYNC_TABLES) {
      expect(await refusal(SyncTableParamsDto, { table })).toEqual([]);
      expect(await refusal(SyncRowParamsDto, { table, id: ROW_ID })).toEqual(
        [],
      );
    }
    expect([...CONFLICT_READABLE_TABLES]).toEqual([
      'attendance_records',
      'grades',
    ]);
    for (const table of CONFLICT_READABLE_TABLES) {
      expect(
        await refusal(SyncConflictRowParamsDto, { table, id: ROW_ID }),
      ).toEqual([]);
    }
  });

  it.each([SyncTableParamsDto, SyncRowParamsDto, SyncConflictRowParamsDto])(
    '%p refuses every hostile table name, naming the table field',
    async (dto) => {
      for (const table of HOSTILE_TABLES) {
        const value =
          dto === SyncTableParamsDto ? { table } : { table, id: ROW_ID };
        expect(await refusal(dto, value)).toEqual(['table']);
      }
    },
  );

  it('refuses a syncable table the conflict read does not serve', async () => {
    for (const table of ['security_rounds', 'students', 'classes']) {
      expect(
        await refusal(SyncConflictRowParamsDto, { table, id: ROW_ID }),
      ).toEqual(['table']);
    }
  });

  it.each([SyncRowParamsDto, SyncConflictRowParamsDto])(
    '%p refuses every non-UUID row id, naming the id field',
    async (dto) => {
      for (const id of HOSTILE_IDS) {
        expect(await refusal(dto, { table: 'grades', id })).toEqual(['id']);
      }
    },
  );

  it('census: every path param on a sync controller is pipe-validated or a class-validator DTO', () => {
    const unvalidated: string[] = [];
    let params = 0;
    for (const controller of SYNC_CONTROLLERS) {
      for (const handler of Object.getOwnPropertyNames(controller.prototype)) {
        if (handler === 'constructor') continue;
        for (const arg of readArguments(controller, handler).args) {
          if (arg.source !== 'param') continue;
          params += 1;
          const dtoValidated =
            arg.key === undefined &&
            typeof arg.metatype === 'function' &&
            arg.metatype !== String &&
            arg.metatype !== Object &&
            getMetadataStorage().getTargetValidationMetadatas(
              arg.metatype,
              '',
              true,
              false,
            ).length > 0;
          if (!dtoValidated && !(arg.key !== undefined && arg.pipeCount > 0)) {
            unvalidated.push(`${controller.name}.${handler} ${arg.key ?? '*'}`);
          }
        }
      }
    }
    expect(params).toBeGreaterThanOrEqual(4);
    expect(unvalidated).toEqual([]);
  });
});
