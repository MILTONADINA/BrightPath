import { useState } from 'react';
import { Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { draftProfileCells, type ProfileCellInput } from '@/lib/api/profile-cells-api';
import type { FormField } from './form-values';
import { IntentForm } from './IntentForm';

const option = (value: string) => ({ value, label: value });

const CELL_FIELDS: FormField[] = [
  {
    name: 'dimension',
    label: 'Dimension',
    type: 'select',
    options: [
      'country',
      'institution',
      'locale',
      'device',
      'identity',
      'provider',
      'journey',
      'data_owner',
    ].map(option),
  },
  { name: 'subject', label: 'Subject', maxLength: 64 },
  { name: 'label', label: 'Label', maxLength: 128 },
  {
    name: 'status',
    label: 'Status',
    type: 'select',
    options: ['EVIDENCED', 'UNAVAILABLE', 'PLANNED'].map(option),
  },
  {
    name: 'evidence_ref',
    label: 'Evidence reference (required when evidenced)',
    maxLength: 256,
    optional: true,
  },
  { name: 'owner', label: 'Owner', maxLength: 128, optional: true },
];

/** A draft is one whole version: a cell left out is not carried over. */
export function ProfileCellDraftForm({
  profileKey,
  onSaved,
}: {
  profileKey: string;
  onSaved: () => void;
}) {
  const [cells, setCells] = useState<ProfileCellInput[]>([]);
  const [round, setRound] = useState(0);
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="h6" component="h2">
            New draft
          </Typography>
          <IntentForm
            key={`cell-${round}`}
            fields={CELL_FIELDS}
            submitLabel="Add cell"
            onDone={() => setRound((n) => n + 1)}
            disabled={cells.length >= 100}
            send={async (_, v) => {
              setCells((all) => [
                ...all,
                {
                  dimension: v.dimension,
                  subject: v.subject,
                  label: v.label,
                  status: v.status,
                  ...(v.evidence_ref ? { evidence_ref: v.evidence_ref } : {}),
                  ...(v.owner ? { owner: v.owner } : {}),
                },
              ]);
            }}
          />
          {cells.map((cell, index) => (
            <Stack key={`${cell.dimension}-${cell.subject}-${index}`} direction="row" spacing={1}>
              <Typography sx={{ flex: 1 }}>
                {cell.dimension} / {cell.subject}: {cell.status}
              </Typography>
              <Button
                sx={{ minHeight: 48 }}
                onClick={() => setCells((all) => all.filter((_, i) => i !== index))}
              >
                Remove
              </Button>
            </Stack>
          ))}
          <IntentForm
            submitLabel="Save draft"
            disabled={cells.length === 0}
            onDone={() => {
              setCells([]);
              onSaved();
            }}
            send={(intent_id) => draftProfileCells({ intent_id, profile_key: profileKey, cells })}
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
