// Ephemeral only. An ambiguous answer retains the original intent until success.
export class AccessIntents {
  private readonly ids = new Map<string, string>();
  private readonly pending = new Set<string>();

  async run(
    scope: string,
    operation: string,
    input: object,
    send: (id: string) => Promise<unknown>
  ) {
    const fields = Object.entries(input)
      .filter(([, value]) => value !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, value]) => [name, typeof value === 'string' ? value.trim() : value]);
    const fingerprint = JSON.stringify([scope, operation, fields]);
    if (this.pending.has(fingerprint)) return false;
    const intent = this.ids.get(fingerprint) ?? crypto.randomUUID();
    this.ids.set(fingerprint, intent);
    this.pending.add(fingerprint);
    try {
      await send(intent);
      this.ids.delete(fingerprint);
      return true;
    } finally {
      this.pending.delete(fingerprint);
    }
  }
}
