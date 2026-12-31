import { Box, MenuItem, TextField, Typography } from '@mui/material';

const metrics = ['startup', 'interaction', 'api', 'payload', 'memory', 'battery', 'storage', 'sync'];
const units = ['milliseconds', 'bytes', 'percent', 'milliamp_hours'];
const conditions = [
  ['model', 'Physical device model'], ['os', 'OS and version'], ['browser', 'Browser or app build'],
  ['name', 'Network profile'], ['power_condition', 'Power condition'], ['storage_condition', 'Storage condition'],
  ['owner', 'Responsible team'], ['evidence_ref', 'Measurement source'],
];
const numbers: [string, string, number, number][] = [
  ['ram_mb', 'Memory (MB)', 1, 1048576], ['storage_gb', 'Storage (GB)', 1, 65536],
  ['downlink_kbps', 'Downlink (kbps)', 1, 10000000], ['rtt_ms', 'Round trip (ms)', 0, 60000],
  ['percentile', 'Percentile', 1, 100], ['sample_size', 'Sample size', 1, 10000000],
];

export function MeasuredBudget() {
  return <>
    <Typography component="h2" variant="h6">Physical device measurement</Typography>
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
      <TextField select label="Metric" name="metric" defaultValue={metrics[0]}>
        {metrics.map(m => <MenuItem key={m} value={m}>{m}</MenuItem>)}
      </TextField>
      <TextField select label="Unit" name="unit" defaultValue={units[0]}>
        {units.map(u => <MenuItem key={u} value={u}>{u.replace(/_/g, ' ')}</MenuItem>)}
      </TextField>
      <TextField required label="Measured value" name="value" helperText="Up to four decimal places"
        slotProps={{ htmlInput: { inputMode: 'decimal', pattern: '[0-9]{1,12}([.][0-9]{1,4})?' } }} />
      {conditions.map(([name, label]) => <TextField key={name} name={name} label={label} required />)}
      {numbers.map(([name, label, min, max]) => <TextField key={name} type="number" name={name} label={label}
        required slotProps={{ htmlInput: { min, max, step: 1 } }} />)}
      {['start', 'end'].map(part => <TextField key={part} type="datetime-local" required name={`window_${part}`}
        label={`Window ${part} (local time)`} slotProps={{ inputLabel: { shrink: true } }} />)}
    </Box>
  </>;
}
