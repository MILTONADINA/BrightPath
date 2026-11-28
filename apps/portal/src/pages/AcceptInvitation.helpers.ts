/** Token from `#t=`, then the legacy `?token=` query, then a `/:token` path. */
export function readInvitationLinkToken(
  hash: string,
  search: string,
  pathToken: string | undefined,
): string | null {
  const fromHash = new URLSearchParams(hash.replace(/^#/, "")).get("t");
  const fromQuery = new URLSearchParams(search).get("token");
  return fromHash || fromQuery || pathToken || null;
}
