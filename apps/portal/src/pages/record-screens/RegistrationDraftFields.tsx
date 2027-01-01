import { useState } from 'react';
import { Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField } from '@mui/material';
export function DraftFields({ late }: { late: boolean }) {
  const [count, setCount] = useState(1);
  return (
    <>
      <TextField
        type="date"
        label="Effective date"
        name="date"
        slotProps={{ inputLabel: { shrink: true } }}
      />
      {late ? (
        <>
          {['drop', 'swap'].map((kind) => (
            <FormControlLabel
              key={kind}
              control={<Checkbox name="changes" value={kind} />}
              label={`Allow late ${kind} with permission`}
            />
          ))}
          <TextField label="Academic notation (optional)" name="notation" />
          {['Notice', 'Refund'].map((label) => (
            <TextField key={label} name={label} label={`${label} decision`} select defaultValue="">
              <MenuItem value="yes">Required</MenuItem>
              <MenuItem value="no">Not required</MenuItem>
            </TextField>
          ))}
        </>
      ) : (
        <>
          {Array.from({ length: count }, (_, i) => (
            <Stack direction="row" spacing={1} key={i}>
              <TextField label="Load kind" name="kind" helperText="Use the name used by courses" />
              <TextField
                label="Maximum load"
                type="number"
                name="limit"
                slotProps={{ htmlInput: { min: 0, step: 1 } }}
              />
            </Stack>
          ))}
          <Stack direction="row">
            <Button disabled={count >= 100} onClick={() => setCount(count + 1)}>
              Add load kind
            </Button>
            <Button disabled={count === 1} onClick={() => setCount(count - 1)}>
              Remove last kind
            </Button>
          </Stack>
          <TextField name="authority" label="Accommodation authority (optional)" />
        </>
      )}
    </>
  );
}
