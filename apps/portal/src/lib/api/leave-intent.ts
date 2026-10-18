/** Attach one identity before transport; serialized retries retain the same intent. */
export function withLeaveIntent(method: string, url: string | undefined, data: unknown): unknown {
  if (method.toLowerCase() !== 'post' || !url || !(
    /^\/staff\/leave\/requests(?:\/[^/]+\/(?:approve|reject|deny|cancel|decisions))?$/.test(url) ||
    /^\/staff\/leave\/emergency-records\/[^/]+\/reconcile$/.test(url)
  )) return data;
  const body: unknown = typeof data === 'string' ? JSON.parse(data) : data;
  if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) {
    throw new Error('A leave mutation requires an object body');
  }
  if (body && 'intent_id' in body) return body;
  return { ...body, intent_id: crypto.randomUUID() };
}

/** The body fragment carrying a caller-held intent; empty so the interceptor mints one. */
export function intentBody(intentId?: string): { intent_id?: string } {
  return intentId ? { intent_id: intentId } : {};
}
