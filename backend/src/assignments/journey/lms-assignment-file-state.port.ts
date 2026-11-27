import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * FR-005: attachments follow reserve -> transfer -> confirm -> scan -> USABLE -> attach, with
 * one-purpose capabilities issued by NestJS (`POST /files/upload-url`, `POST /files/confirm`).
 * The file lifecycle is owned by the file feature; this port is the only way the journey
 * learns a file's state. File state is reported as file state and never changes the
 * submission state.
 */
export type JourneyFileState =
  | 'RESERVED'
  | 'TRANSFERRED'
  | 'SCANNING'
  | 'QUARANTINED'
  | 'USABLE'
  | 'REJECTED'
  | 'UNKNOWN';

export interface JourneyFileStateQuery {
  tenantId: string;
  organizationId: string;
  ownerPrincipalId: string;
  fileIds: readonly string[];
}

export interface LmsJourneyFileStatePort {
  statesFor(
    query: JourneyFileStateQuery,
  ): Promise<Map<string, JourneyFileState>>;
}

export const LMS_JOURNEY_FILE_STATE_PORT = Symbol(
  'LMS_JOURNEY_FILE_STATE_PORT',
);

/**
 * Bound while no BP-FILE row is enabled (spec: "Do not enable any BP-FILE row"): no file is
 * ever USABLE, so text and link attempts work and any file id is refused.
 */
@Injectable()
export class DisabledJourneyFileStatePort implements LmsJourneyFileStatePort {
  statesFor(
    query: JourneyFileStateQuery,
  ): Promise<Map<string, JourneyFileState>> {
    return Promise.resolve(
      new Map(query.fileIds.map((id) => [id, 'UNKNOWN' as JourneyFileState])),
    );
  }
}

/** Only USABLE bytes may be attached; the refusal names each file's state. */
export function assertAllFilesUsable(
  fileIds: readonly string[],
  states: ReadonlyMap<string, JourneyFileState>,
): void {
  const blocked = fileIds.filter((id) => states.get(id) !== 'USABLE');
  if (blocked.length) {
    throw new DomainException(
      ErrorCode.LMS_ASSIGNMENT_FILE_NOT_USABLE,
      'Only files that finished scanning can be attached.',
      {
        files: blocked.map((id) => ({
          fileId: id,
          state: states.get(id) ?? 'UNKNOWN',
        })),
      },
    );
  }
}
