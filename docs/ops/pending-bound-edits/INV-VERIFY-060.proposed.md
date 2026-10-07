### INV-VERIFY-060 — A restore rehearsal MUST fail closed, isolate its target and redact its receipt

**Applies to:** `scripts/ops/restore-rehearsal.mjs` and the receipts it writes;
backup and restore evidence for `BP-GLOBAL-AC-010` and `BP-OPS-READINESS-001`

**Normative:** A restore rehearsal MUST verify the artifact before any restore
target exists: decryption, a complete gzip stream, the pg_dump header and the
size and table floors of the nightly backup job MUST each fail the rehearsal
without starting a target. The target MUST be a container the tool creates with
no network, no published port, no host mount and a RAM-backed data directory,
and the tool MUST NOT accept a caller-supplied connection string or forward the
caller's environment, so it can never restore into or read from any other
database. Passphrases MUST NOT appear in argv, files or the receipt. A pass MUST
rest on restored content (table count against the dump, sentinels, exact counts,
row level security), not on an exit status. A receipt MUST NOT contain artifact
content, credentials or an unredacted diagnostic, and MUST NOT overwrite an
existing file. A statement that a backup is restorable, or that an RPO or RTO is
met, MUST cite such a receipt produced from a real artifact.

**Falsified by:** a rehearsal that starts a target for an undecryptable,
truncated, headerless or below-floor artifact; a docker invocation that omits
`--network none`, publishes a port, mounts a host path or inherits
`DATABASE_URL` or another caller variable; a receipt carrying a DETAIL value, a
quoted data value or a passphrase; a PASS with zero restored tables; an
artifact that changes between the integrity pass and the restore pass and still
passes; a "restore tested" or RPO/RTO claim with no receipt.

**Why:** On 2026-10-07 the repository's only evidence about backups was a CI
history in which 45 percent of calendar days had a dump, the longest gap was 26
days, nothing had ever been restored, and the quarterly restore test in
`docs/deployment/DISASTER_RECOVERY.md` had produced no evidence. A rehearsal
tool that restores production-class data is itself a data-handling surface: if
it can reach a real database, keep a plaintext copy or echo a row into a log it
creates the exposure it exists to guard against.

**Enforced by:** the hermetic suite in `scripts/ops/restore-rehearsal.test.mjs`
(gate `[61]`): fail-closed integrity, isolation arguments, environment
allowlist, redaction, content verification, receipt contract and the
documentation drift check, each mutation-proven (the record of 24 mutations, with
its harness, is kept beside the operator documentation). The opt-in end-to-end
suite in the same file (`BP_RESTORE_REHEARSAL_E2E=1`) exercises a real container
and a real pg_dump of a synthetic database.

**Limits:** The claim half ("a restorable claim MUST cite a receipt") is a
review obligation, not a mechanical check; the gate proves the tool, not that
anyone ran it. The age decryption path (`--decrypt-with -- age ...`) is
untested because age was not installed where the suite was written. The hosted
Supabase restore is covered by the staging rehearsal of census item LB-31, not
by this tool.

