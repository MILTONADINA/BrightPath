/** Legitimate CURRENT file record for reservation/reference read fixtures. */
export function servableStorageRecord(path: string) {
  return {
    lifecycle_state: 'USABLE',
    custody_state: 'USABLE',
    deleted_at: null,
    promoted_object_ref: `${path}/promoted`,
    promoted_digest: 'fixture-digest',
    verified_digest: 'fixture-digest',
    promoted_path: null,
  };
}
