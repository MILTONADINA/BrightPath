export function attestBlockReason(args: {
  stopped: boolean;
  claimState: string | undefined;
  claimVersion: number | undefined;
  entryVersion: number;
  counted: number;
}): string | null {
  if (args.stopped) return 'Attestation is stopped while the placement is suspended or unsafe.';
  if (!args.claimState) return 'The claim state has not loaded.';
  if (args.claimVersion !== undefined && args.claimVersion !== args.entryVersion) {
    return 'This entry changed after the page loaded. Reload to attest the current version.';
  }
  if (args.claimState === 'disputed') return 'A disputed version cannot be attested until resolved.';
  if (args.claimState === 'superseded') return 'This version was corrected; attest the newer entry.';
  if (args.counted > 0) return 'This version already has a counted supervisor attestation.';
  return null;
}
