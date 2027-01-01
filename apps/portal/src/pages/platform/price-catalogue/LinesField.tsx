import { Button, MenuItem, Stack, TextField } from '@mui/material';
import { LEVELS, emptyLine, lineShape, type LineForm, type RuleKey } from './price-lines';

export function LinesField({
  record,
  lines,
  busy,
  onChange,
}: {
  record: RuleKey | 'parameter';
  lines: LineForm[];
  busy: boolean;
  onChange: (next: LineForm[]) => void;
}) {
  const shape = lineShape(record);
  const edit = (at: number, field: keyof LineForm, value: string) =>
    onChange(lines.map((line, index) => (index === at ? { ...line, [field]: value } : line)));
  return (
    <Stack spacing={1}>
      {lines.map((line, at) => (
        <Stack key={at} direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          {shape.level && (
            <TextField
              select
              fullWidth
              label={`Level ${at + 1}`}
              value={line.label}
              disabled={busy}
              onChange={(e) => edit(at, 'label', e.target.value)}
            >
              {LEVELS.map((level) => (
                <MenuItem key={level} value={level}>
                  {level}
                </MenuItem>
              ))}
            </TextField>
          )}
          {shape.range && (
            <>
              <TextField
                fullWidth
                label={`From ${at + 1}`}
                value={line.min}
                disabled={busy}
                onChange={(e) => edit(at, 'min', e.target.value)}
              />
              <TextField
                fullWidth
                label={`To ${at + 1}`}
                value={line.max}
                disabled={busy}
                onChange={(e) => edit(at, 'max', e.target.value)}
              />
            </>
          )}
          <TextField
            fullWidth
            label={`${shape.value} ${at + 1}`}
            value={line.value}
            disabled={busy}
            onChange={(e) => edit(at, 'value', e.target.value)}
          />
        </Stack>
      ))}
      {shape.many && (
        <Stack direction="row" spacing={1}>
          <Button
            disabled={busy || lines.length >= 50}
            onClick={() => onChange([...lines, emptyLine()])}
          >
            Add line
          </Button>
          <Button disabled={busy || lines.length < 2} onClick={() => onChange(lines.slice(0, -1))}>
            Remove last line
          </Button>
        </Stack>
      )}
    </Stack>
  );
}
