/**
 * b0101: the evidence of one application. The file is hashed in the browser and
 * stays on this device; only its SHA-256 and kind are sent.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

export interface ChosenFile {
  name: string;
  sha256: string;
}

const KINDS = [
  ['certificate', 'Certificate'],
  ['transcript', 'Transcript'],
  ['identity', 'Identity document'],
  ['other', 'Other'],
] as const;

async function hash(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

interface Props {
  kind: string;
  file: ChosenFile | null;
  onKind: (kind: string) => void;
  onFile: (file: ChosenFile | null) => void;
}

export function EvidenceFileField({ kind, file, onKind, onFile }: Props) {
  const [unread, setUnread] = useState(false);
  const choose = async (chosen: File | undefined) => {
    onFile(null);
    setUnread(false);
    if (!chosen) return;
    try {
      onFile({ name: chosen.name, sha256: await hash(chosen) });
    } catch {
      setUnread(true);
    }
  };
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      <TextField select required label="Evidence type" value={kind} onChange={(e) => onKind(e.target.value)}>
        {KINDS.map(([key, label]) => (
          <MenuItem key={key} value={key}>
            {label}
          </MenuItem>
        ))}
      </TextField>
      <Button component="label" variant="outlined" sx={{ justifySelf: 'start', minHeight: 48 }}>
        Evidence file
        <input
          type="file"
          aria-label="Evidence file"
          hidden
          onChange={(e) => void choose(e.target.files?.[0])}
        />
      </Button>
      {file && <Typography variant="body2">Chosen: {file.name}. The file stays on this device.</Typography>}
      {unread && <Typography role="alert">That file could not be read. Choose it again.</Typography>}
    </Box>
  );
}
