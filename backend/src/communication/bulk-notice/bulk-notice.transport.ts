import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export const BULK_NOTICE_TRANSPORT = Symbol('BULK_NOTICE_TRANSPORT');

export interface BulkNoticeTransport {
  deliver(
    recipientUserIds: readonly string[],
  ): Promise<{ recipientUserId: string; ref: string }[]>;
}

/**
 * features/feature-09 FR-030: the only bound transport. It returns a receipt
 * reference per recipient and sends nothing anywhere.
 */
@Injectable()
export class TestBulkNoticeTransport implements BulkNoticeTransport {
  deliver(recipientUserIds: readonly string[]) {
    return Promise.resolve(
      recipientUserIds.map((recipientUserId) => ({
        recipientUserId,
        ref: `test:${randomUUID()}`,
      })),
    );
  }
}
