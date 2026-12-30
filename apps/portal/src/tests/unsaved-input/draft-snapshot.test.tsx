import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { Button, Stack, TextField } from '@mui/material';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { mountGuarded, unloadPrevented } from './guard-test-helper';

function Editor() {
  const [draft, setDraft] = useState('');
  const [sent, setSent] = useState('');
  const [unresolved, setUnresolved] = useState(false);
  const markSaved = useUnsavedDraft(draft, unresolved);
  return <Stack>
    <TextField label="Draft" value={draft} onChange={(e) => setDraft(e.target.value)} />
    <Button onClick={() => { setSent(draft); setUnresolved(true); }}>Send</Button>
    <Button onClick={() => { markSaved(sent); setUnresolved(false); }}>Acknowledge</Button>
    <Button onClick={() => setUnresolved(false)}>Definite refusal</Button>
  </Stack>;
}

describe('snapshot adapter to the shared guard', () => {
  it('does not acknowledge newer edits when an older receipt arrives', () => {
    mountGuarded(<Editor />);
    fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'sent' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'newer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge' }));
    expect(screen.getByLabelText('Draft')).toHaveValue('newer');
    expect(unloadPrevented()).toBe(true);
    fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'sent' } });
    expect(unloadPrevented()).toBe(false);
  });
  it('protects unresolved sends even if the draft matches its clean baseline', () => {
    mountGuarded(<Editor />);
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(unloadPrevented()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Definite refusal' }));
    expect(unloadPrevented()).toBe(false);
  });
});
