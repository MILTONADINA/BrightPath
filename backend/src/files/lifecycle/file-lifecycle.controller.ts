import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { SkipIdempotency } from '../../common/skip-idempotency.decorator';
import { DurableProcessAdmissionGuard } from '../../common/durable-process/durable-process-admission.guard';
import { DurableMutation } from '../../common/durable-process/durable-mutation.decorator';
import {
  DurableProcessFileReservationResponseDto,
  DurableProcessReacquireFileDto,
} from '../dto/durable-process-file-reservation.dto';
import { fileCallerFrom } from './file-authority.helper';
import { FileReservationService } from './file-reservation.service';
import { FileConfirmationService } from './file-confirmation.service';

/** Staff only; guardian/student surfaces stay disabled. Grants decide further. */
const FILE_STAFF_ROLES = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.BURSAR,
  UserRole.LIBRARIAN,
  UserRole.NURSE,
  UserRole.COUNSELOR,
  UserRole.HOD,
  UserRole.LECTURER,
];
const PER_PRINCIPAL = { long: { limit: 10, ttl: 60_000 } };
const DISABLED =
  'RELEASE.OPERATION.DISABLED while OWNER-FILE-001 holds (FR-018).';
// FR-007/FR-016: reserve/reacquire responses carry the capability, so they
// never enter the shared idempotency_keys cache (INTENT_ONLY). Replay safety is
// intent_id under the tenant lock (reserve) and the offset CAS (reacquire).
// DurableProcessAdmissionGuard runs first (FR-018). POST /files/reservations and
// :ref/confirm duplicated the feature 54 routes (feature 15 l.207: the route and
// DTO contract are owned by feature 54) and were removed (OP-DEDUP-FILES); their
// refusals live on the feature 54 handlers.

@ApiTags('Files')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'OPERATION.NOT_PERMITTED or quota refusal',
})
@ApiNotFoundResponse({ description: `FILE.NOT_FOUND, or ${DISABLED}` })
@ApiTooManyRequestsResponse({ description: 'Rate limited; see Retry-After' })
@Controller('files/reservations')
@UseGuards(DurableProcessAdmissionGuard, SupabaseGuard, RolesGuard)
export class FileLifecycleController {
  constructor(
    private readonly reservations: FileReservationService,
    private readonly confirmations: FileConfirmationService,
  ) {}

  @Post(':ref/reacquire')
  @HttpCode(HttpStatus.OK)
  @Roles(...FILE_STAFF_ROLES)
  @Throttle(PER_PRINCIPAL)
  @SkipIdempotency()
  @DurableMutation('file.reserve.reacquire', 'INTENT_ONLY')
  @ApiParam({ name: 'ref', description: 'Opaque reservation reference' })
  @ApiOperation({
    summary: 'Reacquire a fresh transfer capability (FR-007)',
    description:
      'Revalidates caller, purpose, scope, object and offset; answers a fresh capability or a typed denial.',
  })
  @ApiOkResponse({ type: DurableProcessFileReservationResponseDto })
  @ApiBadRequestResponse({ description: 'VALIDATION.FIELD_INVALID' })
  @ApiConflictResponse({
    description: 'FILE.RESERVATION.INVALID or FILE.STATE.CONFLICT',
  })
  reacquire(
    @Param('ref') ref: string,
    @Body() dto: DurableProcessReacquireFileDto,
    @Req() req: Request,
  ): Promise<DurableProcessFileReservationResponseDto> {
    return this.reservations.reacquire(ref, dto, fileCallerFrom(req));
  }
}
