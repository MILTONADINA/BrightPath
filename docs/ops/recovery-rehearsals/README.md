# Recovery rehearsal receipts (feature 81 FR-002, US-81.1, SC-002)

A receipt records one rehearsed recovery against the exact artifact. It is
evidence only when every field is filled from a real run. The checked-in
`receipt.template.json` has `"template": true` and blank measurements; it is
never evidence and the evaluator always fails it. Never invent a measurement.

## Fields

| Field | Meaning |
|-------|---------|
| `template` | `false` on a real receipt. |
| `artifactDigest` | Digest of the exact release artifact the rehearsal ran against. |
| `recoveryClass` | One of `BACKUP_RESTORE`, `MIGRATION`, `MIXED_VERSION`, `FEATURE_DISABLE`, `PROVIDER_OUTAGE`, `REGIONAL_DEPENDENCY_FAILURE`, `MANUAL_OPERATION`. |
| `scenario` | What was rehearsed, including what the run did not cover. |
| `failureAt` | Instant of the simulated failure (start of the outage clock). |
| `lastRecoverablePointAt` | Latest instant whose data survived the recovery (for a backup restore, the dump instant). |
| `serviceRestoredAt` | Instant the recovery was verified. |
| `recordedAt` | Instant the receipt was written. |
| `measuredRtoSeconds` | `serviceRestoredAt - failureAt`, measured. |
| `measuredRpoSeconds` | `failureAt - lastRecoverablePointAt`, measured. |
| `effectsReconciled`, `effectsReissued` | From the post-restore reconciliation report (`reconciliation` in the `POST /backup/restore` response). `effectsReissued` above 0 misses the rehearsal. |
| `evidenceRef` | Reference to the retained evidence (for the drill, the backup archive digest). |
| `backupArchiveDigest` | sha256 of the restored archive (backup restores only). |
| `realArtifact` | `true` only for a real backup archive, not a synthetic fixture. |
| `signalRef` | The production signal that detects this failure (for example `restore_duration_seconds`). |
| `runbookRef` | The runbook followed. |
| `heartbeatAt` | Last successful backup heartbeat known when the receipt was written; `null` if unknown. |

## Producing a receipt

`deploy/selfhost/backup/restore-drill.sh` writes a receipt when
`BP_DRILL_RECEIPT_OUT` is set (see the script header for the other inputs).
Fields the drill cannot know (release artifact digest, signal, effect counts,
heartbeat, whether the archive is a real production backup) stay blank until
the operator supplies them through the documented environment variables.

## Evaluating a receipt

The RTO/RPO targets are owner decisions (OWNER-OPS-001-TARGETS: RTO 4 h, RPO
24 h, evidence-gated) and are passed as arguments; the evaluator has no default:

```bash
node scripts/evaluate-recovery-rehearsal.mjs \
  --receipt docs/ops/recovery-rehearsals/<receipt>.json \
  --artifact-digest <sha256:...> \
  --rto-target-seconds 14400 --rpo-target-seconds 86400 \
  [--heartbeat-at <current heartbeat ISO instant>]
```

The targets are claimable (exit 0) only when the verdict is `MET`, the backup
heartbeat is green (at most 26 h old) and the receipt is at most 35 days old
(OPS-BACKUP-002). The claimable RTO is the measured value plus 50 percent.
