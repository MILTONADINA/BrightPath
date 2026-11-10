/** One id per user action. Browsers without crypto.randomUUID (insecure origins) get a unique fallback. */
export function newOperationId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
