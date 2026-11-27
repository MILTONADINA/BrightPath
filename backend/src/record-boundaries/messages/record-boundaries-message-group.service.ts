import { Injectable } from '@nestjs/common';
import { RECORD_BOUNDARY_OPERATIONS } from '../../common/capabilities/record-boundaries.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { RecordBoundariesMessageGroupSendDto } from './dto/record-boundaries-messages-send.dto';
import type { RecordBoundariesMessageSnapshotDto } from './dto/record-boundaries-messages-response.dto';
import { assertMessageSendAdmitted } from './message-audience-access.helper';

/**
 * Group message (FR-029, BP-MESSAGE-GROUP-001). FR-029 requires an explicitly
 * managed group whose membership at send/read/effect time, participant changes,
 * history visibility, concurrent send and removal are explicit. Neither the
 * feature spec nor BLUEPRINT defines who manages a group, what history a new
 * member sees or what a removed member keeps, and blocking is undefined too.
 * So no group is created and every send refuses: first the deny-by-default
 * admission (MESSAGE_AUDIENCE_NOT_APPROVED), then MESSAGE_GROUP_RULES_UNDEFINED.
 * Nothing is read and nothing is written.
 */
@Injectable()
export class RecordBoundariesMessageGroupService {
  send(
    _actorId: string,
    _tenantId: string,
    roles: readonly string[],
    _dto: RecordBoundariesMessageGroupSendDto,
  ): Promise<RecordBoundariesMessageSnapshotDto> {
    assertMessageSendAdmitted(
      RECORD_BOUNDARY_OPERATIONS.MESSAGE_GROUP_SEND,
      roles,
    );
    return Promise.reject(
      new DomainException(
        ErrorCode.MESSAGE_GROUP_RULES_UNDEFINED,
        'Group messages stay off until group membership and history rules are approved',
      ),
    );
  }
}
