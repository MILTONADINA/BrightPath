/**
 * feature-17 Staff detail partitions (Screen Requirements, FR-009): one tab
 * per purpose partition, shown only when the viewer holds that partition's
 * capability. Each tab states its purpose and that reads are audited. A denied
 * or not-found read shows the same "no access" state, so it never reveals
 * whether data exists. Payloads are held in component memory only and are
 * dropped on tab change or unmount (no cached partition payload, FR-006).
 */
import { useEffect, useId, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  STAFF_DATA_PARTITIONS,
  readStaffPartition,
  type HrPartitionResult,
  type StaffDataPartition,
} from '@/lib/api/hr-employments';
import { classifyEmploymentError, type EmploymentError } from './employmentErrors';
import {
  EmploymentDenied,
  EmploymentDisabled,
  EmploymentEmpty,
  EmploymentErrorAlert,
  EmploymentLoading,
} from './EmploymentStatePanels';
import { wrapTextSx } from './EmploymentStatePanels.helpers';
import { PartitionWriteForm } from './PartitionWriteForm';

const PARTITION_COPY: Record<StaffDataPartition, { label: string; purpose: string }> = {
  contact: { label: 'Contact', purpose: 'Work and emergency contact details.' },
  identity: { label: 'Identity and right to work', purpose: 'Identity and right-to-work evidence.' },
  safeguarding: { label: 'Safeguarding checks', purpose: 'Safeguarding and background check outcomes.' },
  qualifications: { label: 'Qualifications', purpose: 'Qualifications and certifications.' },
  health: { label: 'Health and accommodation', purpose: 'Health information and workplace accommodations.' },
  conduct: { label: 'Conduct and grievance', purpose: 'Conduct and grievance records.' },
  performance: { label: 'Performance', purpose: 'Performance records.' },
  compensation: { label: 'Compensation', purpose: 'Compensation terms.' },
  bank_tax: { label: 'Bank and tax', purpose: 'Bank and tax details.' },
};

function PayloadView({ payload }: { payload: unknown }) {
  if (typeof payload !== 'object' || payload === null) {
    return <Typography variant="body2" sx={wrapTextSx}>{String(payload)}</Typography>;
  }
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1 }}>
      {Object.entries(payload as Record<string, unknown>).map(([key, value]) => (
        <Box key={key}>
          <Typography component="dt" variant="caption" color="text.secondary">{key}</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, ...wrapTextSx }}>
            {typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '-')}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

interface PanelProps {
  staffId: string;
  partition: StaffDataPartition;
  online: boolean;
  readable: boolean;
  /** The record to write against; absent where the viewer may not write. */
  writeTo?: string;
}

function PartitionPanel({ staffId, partition, online, readable, writeTo }: PanelProps) {
  const [purpose, setPurpose] = useState('');
  const [purposeError, setPurposeError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<HrPartitionResult | null>(null);
  const [error, setError] = useState<EmploymentError | null>(null);
  const copy = PARTITION_COPY[partition];

  const read = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = purpose.trim();
    if (trimmed.length < 1 || trimmed.length > 200) {
      setPurposeError('Say why you need to read this (up to 200 characters).');
      return;
    }
    setPurposeError(null);
    if (!online) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      setResult(await readStaffPartition(staffId, partition, trimmed));
    } catch (e: unknown) {
      setError(classifyEmploymentError(e));
    } finally {
      setLoading(false);
    }
  };

  if (error?.kind === 'disabled') return <EmploymentDisabled what={copy.label} />;
  if (error && (error.kind === 'denied' || error.kind === 'notFound')) return <EmploymentDenied />;

  const writer = writeTo && <PartitionWriteForm employmentId={writeTo} partition={partition} online={online} />;
  if (!readable) {
    return (
      <Box sx={{ display: 'grid', gap: 2, pt: 2 }}>
        <Typography variant="body2" sx={wrapTextSx}>{copy.purpose}</Typography>
        {writer}
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'grid', gap: 2, pt: 2 }}>
      <Typography variant="body2" sx={wrapTextSx}>{copy.purpose}</Typography>
      <Typography variant="body2">
        Every read of this information is recorded in the audit log with the reason you give.
      </Typography>
      <Box component="form" noValidate onSubmit={(e) => void read(e)} sx={{ display: 'grid', gap: 1.5 }}>
        <TextField label="Reason for reading" required value={purpose}
          onChange={(e) => setPurpose(e.target.value)} error={!!purposeError}
          helperText={purposeError} slotProps={{ htmlInput: { maxLength: 200 } }} />
        <Box>
          <Button type="submit" variant="outlined" disabled={loading || !online}>Read {copy.label}</Button>
        </Box>
      </Box>
      {loading && <EmploymentLoading label={`Reading ${copy.label}…`} />}
      {error && <EmploymentErrorAlert error={error} />}
      {result && result.data.length === 0 && <EmploymentEmpty>Nothing recorded.</EmploymentEmpty>}
      {result && result.data.length > 0 && (
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 2 }}>
          {result.data.map((row) => (
            <Box component="li" key={row.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
              <Typography variant="caption" component="p">Classification: {row.classification}</Typography>
              <PayloadView payload={row.payload} />
            </Box>
          ))}
        </Box>
      )}
      {writer}
    </Box>
  );
}

export interface PartitionTabsProps {
  staffId: string;
  /** Partitions whose read capability the viewer holds. Empty = deny all. */
  heldPartitions: readonly StaffDataPartition[];
  /** Partitions whose write capability the viewer holds. */
  writablePartitions?: readonly StaffDataPartition[];
  employmentId?: string | null;
  online: boolean;
}

export function PartitionTabs({ staffId, heldPartitions, writablePartitions = [], employmentId, online }: PartitionTabsProps) {
  const writable = employmentId ? writablePartitions : [];
  const shown = STAFF_DATA_PARTITIONS.filter((p) => heldPartitions.includes(p) || writable.includes(p));
  const baseId = useId();
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (active >= shown.length) setActive(0);
  }, [active, shown.length]);

  if (shown.length === 0) {
    return <EmploymentDenied label="You do not have access to any staff information sections." />;
  }
  const partition = shown[Math.min(active, shown.length - 1)];
  return (
    <Box>
      <Tabs value={Math.min(active, shown.length - 1)} onChange={(_, v: number) => setActive(v)}
        variant="scrollable" scrollButtons="auto" aria-label="Staff information sections">
        {shown.map((p, i) => (
          <Tab key={p} label={PARTITION_COPY[p].label} id={`${baseId}-tab-${i}`}
            aria-controls={`${baseId}-panel-${i}`} sx={{ textTransform: 'none' }} />
        ))}
      </Tabs>
      <Box role="tabpanel" id={`${baseId}-panel-${active}`} aria-labelledby={`${baseId}-tab-${active}`}>
        {/* key remounts the panel so a previous section's payload is dropped */}
        <PartitionPanel key={partition} staffId={staffId} partition={partition} online={online}
          readable={heldPartitions.includes(partition)}
          writeTo={employmentId && writable.includes(partition) ? employmentId : undefined} />
      </Box>
    </Box>
  );
}
