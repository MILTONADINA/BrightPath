import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiExtraModels, getSchemaPath } from '@nestjs/swagger';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { SyncPushGradeDto } from './dto/sync-push-grade.dto';
import { SyncPushRecordDto } from './dto/sync-push-record.dto';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';

/** Publish the strict table-specific wire union for every dynamic sync route. */
export function ApiSyncPushBody() {
  return applyDecorators(
    ApiExtraModels(
      SyncPushRecordDto,
      SyncPushAttendanceDto,
      SyncPushGradeDto,
      SyncPushClinicVisitDto,
      SyncPushSecurityRoundDto,
    ),
    ApiBody({
      required: true,
      schema: {
        oneOf: [
          { $ref: getSchemaPath(SyncPushAttendanceDto) },
          { $ref: getSchemaPath(SyncPushGradeDto) },
          { $ref: getSchemaPath(SyncPushClinicVisitDto) },
          { $ref: getSchemaPath(SyncPushSecurityRoundDto) },
        ],
      },
    }),
  );
}
