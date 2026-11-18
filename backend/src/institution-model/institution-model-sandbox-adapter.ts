import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

/**
 * Sandbox-only thank-you channel. It makes no network call and holds no keys:
 * a receipt is a local reference, never provider confirmation. A live provider
 * adapter is an owner decision and is not wired here.
 */
@Injectable()
export class InstitutionModelSandboxAdapter {
  send(messageId: string): { receiptRef: string } {
    return { receiptRef: `sandbox:${messageId}:${randomUUID()}` };
  }
}
