### INV-VERIFY-065 — A restore rehearsal MUST fail closed, isolate its target and redact its receipt

**Applies to:** `scripts/ops/restore-rehearsal.mjs` and the receipts it writes;
backup and restore evidence for `BP-GLOBAL-AC-010` and `BP-OPS-READINESS-001`

**Normative:** A restore rehearsal MUST verify the artifact before any restore
target exists: decryption, a complete gzip stream, the pg_dump header, the
pg_dump completion line and the size and table floors of the nightly backup job
MUST each fail the rehearsal without starting a target. The target MUST be a
container the tool creates with no network, no published port, no host mount and
a RAM-backed data directory, and the tool MUST NOT accept a caller-supplied
connection string, so it can never restore into or read from any other
database. A child process MUST receive no caller environment variable outside
this allowlist, which MUST NOT name a database, cloud or token variable:
`PATH`, `HOME`, `USER`, `LOGNAME`, `LANG`, `LC_ALL`, `LC_CTYPE`, `TMPDIR`,
`TERM`, `DOCKER_HOST`, `DOCKER_CONTEXT`, `DOCKER_CONFIG`, `XDG_RUNTIME_DIR`,
`XDG_CONFIG_HOME`, `GNUPGHOME`, `GPG_TTY`. The plaintext dump MUST NOT be
streamed to a Docker endpoint that the client does not report as a local
socket, named pipe or loopback address unless the operator passes
`--allow-remote-docker`, and the receipt MUST record the endpoint kind.
Passphrases MUST NOT appear in argv, files or the receipt. A pass MUST rest on
restored content (table count against the dump, sentinels, exact counts, row
level security), not on an exit status, and the target container MUST be
confirmed removed: a container that cannot be confirmed removed, or a run
interrupted by a signal, MUST fail the rehearsal, and an interrupted run MUST
start no further work and remove its target first. A receipt MUST NOT contain
artifact content, credentials, a quoted data value or an unredacted
diagnostic, MUST NOT report a recovery point for a dump instant later than the
assumed loss, and MUST NOT overwrite an existing file. A statement that a
backup is restorable, or that an RPO or RTO is met, MUST cite such a receipt
produced from a real artifact.

**Falsified by:** a rehearsal that starts a target for an undecryptable,
truncated (no gzip end, or no pg_dump completion line), headerless or
below-floor artifact; a docker invocation that omits `--network none`,
publishes a port, mounts a host path, or gives a child process `DATABASE_URL`
or any other caller variable outside the allowlist (docker, gpg or a decrypt
filter alike); a dump streamed to a `tcp://` or `ssh://` daemon without
`--allow-remote-docker`; a passphrase in argv; a receipt carrying a DETAIL
value, a quoted data value (including the first line of one that spans lines)
or a passphrase; a PASS with zero restored tables; a PASS when the target
container could not be confirmed removed; a signal that lets the restore or the
verification run on, or that leaves the container behind; an RPO of zero for a
dump taken after the assumed loss; an artifact that changes between the
integrity pass and the restore pass and still passes; a "restore tested" or
RPO/RTO claim with no receipt.

**Why:** On 2026-10-07 the repository's only evidence about backups was a CI
history in which, once the 54 "successful" runs from before the `DATABASE_URL`
secret existed are set aside (they archived nothing: audit finding SG-4),
usable dumps existed for 32 of the 188 calendar days since 2026-04-03 (17
percent), the longest gap between two of them was 26 days, nothing had ever
been restored, and the quarterly restore test in
`docs/deployment/DISASTER_RECOVERY.md` had produced no evidence. A rehearsal
tool that restores production-class data is itself a data-handling surface: if
it can reach a real database, keep a plaintext copy, send the dump to another
machine or echo a row into a log it creates the exposure it exists to guard
against.

**Enforced by:** the hermetic suite in `scripts/ops/restore-rehearsal.test.mjs`
(gate `[66]`): fail-closed integrity, isolation arguments, environment
allowlist, endpoint refusal, interruption and cleanup, redaction, content
verification, receipt contract and the documentation drift checks, each
mutation-proven (the record of 80 single-edit mutations, all killed, with its
harness, is kept beside the operator documentation). The opt-in end-to-end suite in the same file
(`BP_RESTORE_REHEARSAL_E2E=1`) exercises a real container and a real pg_dump of
a synthetic database.

**Limits:** The claim half ("a restorable claim MUST cite a receipt") is a
review obligation, not a mechanical check; the gate proves the tool, not that
anyone ran it. A Docker socket can be forwarded to another machine; the client
cannot tell, so the endpoint rule guards against the common mistake and is not
a proof of locality. The age decryption path (`--decrypt-with -- age ...`) is
untested because age was not installed where the suite was written. The hosted
Supabase restore is covered by the staging rehearsal of census item LB-31, not
by this tool.

