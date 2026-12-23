export class PlatformPaymentEvidence {
  reserved(_scope: unknown): Promise<unknown> {
    return Promise.reject(new Error('not built'));
  }
  reconcile(_scope: unknown, _provider: string): Promise<unknown> {
    return Promise.reject(new Error('not built'));
  }
}
