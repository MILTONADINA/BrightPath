export function moduleLabelFor(labels: Readonly<Record<string, string>> | undefined, id: string): string {
  return labels?.[id] ?? `Module ${id.slice(0, 8)}`;
}
