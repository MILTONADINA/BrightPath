/**
 * Feature 80 FR-023.c: record evidence, or a correction that names the record it
 * supersedes. A correction keeps the surface, kind, artifact and release of its
 * target. Online only.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQueryClient } from '@tanstack/react-query';
import { ReleasePicker } from './ReleasePicker';
import {
  RECORDS_KEY,
  RECORD_KINDS,
  RECORD_RESULTS,
  type EvidenceRecord,
  type PublishedRelease,
  type RecordKind,
  type RecordResult,
} from './release-evidence-api';
import { SURFACES, type Surface } from './security-posture-api';
import { COPY } from './security-posture-model';
import { Mono } from './SecurityPostureParts';
import { useRecordEvidence } from './useRecordEvidence';

const TREE_HASH = /^[0-9a-f]{40}$/;
const POPULATION = /^\d{1,9}$/;

interface Props {
  online: boolean;
  target: EvidenceRecord | null;
  onDone: () => void;
}

export function RecordEvidenceForm({ online, target, onDone }: Props) {
  const client = useQueryClient();
  const { send, busy, error, done } = useRecordEvidence();
  const [release, setRelease] = useState<PublishedRelease | null>(null);
  const [surface, setSurface] = useState<Surface>(target?.surface ?? 'backend');
  const [kind, setKind] = useState<RecordKind>(target?.kind ?? 'SCAN');
  const [result, setResult] = useState<RecordResult>(target?.result ?? 'PASS');
  const [treeHash, setTreeHash] = useState(target?.tree_hash ?? '');
  const [population, setPopulation] = useState(target ? String(target.population_count) : '');

  const bound = target?.release_manifest_digest
    ? { release_manifest_digest: target.release_manifest_digest, artifact_digest: target.artifact_digest }
    : release;
  const artifact = target?.artifact_digest ?? release?.artifact_digest ?? null;
  const ready = !!bound && TREE_HASH.test(treeHash) && POPULATION.test(population);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!online || !ready || !bound || !artifact) return;
    const stored = await send({
      release_manifest_digest: bound.release_manifest_digest,
      artifact_digest: artifact,
      surface,
      tree_hash: treeHash,
      kind,
      result,
      population_count: Number(population),
      ...(target ? { supersedes_id: target.id } : {}),
    });
    if (!stored) return;
    await client.invalidateQueries({ queryKey: RECORDS_KEY });
    await client.invalidateQueries({ queryKey: ['security-posture', 'release-evidence'] });
  }

  const select = <T extends string>(label: string, value: T, options: readonly T[], set: (v: T) => void, locked = false) => (
    <TextField select label={label} value={value} disabled={locked} onChange={(e) => set(e.target.value as T)}>
      {options.map((option) => (
        <MenuItem key={option} value={option}>
          {option}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <Paper component="section" aria-labelledby="record-evidence-heading" variant="outlined" sx={{ p: 2 }}>
      <Stack component="form" spacing={2} onSubmit={(e) => void submit(e)}>
        <Typography id="record-evidence-heading" component="h2" variant="h6">
          {target ? 'Correct a record' : 'Record evidence'}
        </Typography>
        {target && (
          <Alert severity="info" action={<Button onClick={onDone}>Cancel correction</Button>}>
            Correcting the {target.kind} record for {COPY.surfaces[target.surface]}: <Mono>{target.id}</Mono>
          </Alert>
        )}
        {!target?.release_manifest_digest && <ReleasePicker picked={release} onPick={setRelease} />}
        {artifact && (
          <Typography sx={{ overflowWrap: 'anywhere' }}>
            Artifact digest: <Mono>{artifact}</Mono>
          </Typography>
        )}
        {select('Record surface', surface, SURFACES, setSurface, !!target)}
        {select('Record kind', kind, RECORD_KINDS, setKind, !!target)}
        {select('Result', result, RECORD_RESULTS, setResult)}
        <TextField
          label="Source tree hash"
          value={treeHash}
          onChange={(e) => setTreeHash(e.target.value.trim())}
          helperText="40 lowercase hexadecimal characters"
          error={treeHash !== '' && !TREE_HASH.test(treeHash)}
        />
        <TextField
          label="Population checked"
          value={population}
          onChange={(e) => setPopulation(e.target.value.trim())}
          slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          error={population !== '' && !POPULATION.test(population)}
        />
        {error && <Alert severity="error">{error}</Alert>}
        {done && <Alert severity="success">The record was stored.</Alert>}
        <Button type="submit" variant="contained" disabled={!online || busy || !ready}>
          {target ? 'Record correction' : 'Record evidence'}
        </Button>
      </Stack>
    </Paper>
  );
}
