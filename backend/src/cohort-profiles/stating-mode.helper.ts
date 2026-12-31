/** API_DESIGN_SPEC §1: a keyset list answer states its paging mode. */
export async function statingMode<T extends object>(page: Promise<T>) {
  return { ...(await page), pagination: 'LIVE_KEYSET' as const };
}
