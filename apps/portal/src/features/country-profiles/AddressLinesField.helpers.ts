export function joinAddressLines(lines: string[]): string {
  return lines.filter((l) => l.trim().length > 0).join('\n');
}
