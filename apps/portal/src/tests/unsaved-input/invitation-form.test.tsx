import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { InviteStaffForm } from '@/components/identity/InviteStaffForm';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';

function form(onSubmit = vi.fn()) {
  return <InviteStaffForm
    state={{ kind: 'ready', data: {
      schools: [{ value: 'school-1', label: 'School one' }, { value: 'school-2', label: 'School two' }],
      ceilingOptions: [{ value: 'teacher', label: 'Teacher' }],
    } }}
    online submitting={false} result={null} onSubmit={onSubmit} onRevoke={vi.fn()}
  />;
}

describe('staff invitation draft', () => {
  it('does not warn for untouched default choices', () => {
    mountGuarded(form());
    expect(unloadPrevented()).toBe(false);
    leaveEditor();
    expect(screen.getByText('Destination')).toBeInTheDocument();
  });

  it('warns for typed email, preserves it on Stay, and releases on undo', async () => {
    mountGuarded(form());
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: 'staff@example.test' } });
    expect(unloadPrevented()).toBe(true);
    leaveEditor();
    fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    expect(screen.getByLabelText(/Email address/)).toHaveValue('staff@example.test');
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: '' } });
    expect(unloadPrevented()).toBe(false);
  });

  it('guards a changed school even without text', () => {
    mountGuarded(form());
    fireEvent.change(screen.getByLabelText(/School/), { target: { value: 'school-2' } });
    expect(unloadPrevented()).toBe(true);
  });

  it('a refused submission keeps the draft dirty', async () => {
    const submit = vi.fn().mockResolvedValue(false);
    mountGuarded(form(submit));
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: 'staff@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(unloadPrevented()).toBe(true);
    expect(screen.getByLabelText(/Email address/)).toHaveValue('staff@example.test');
  });

  it('acknowledges only the sent snapshot, not input typed during the request', async () => {
    let resolve: (saved: boolean) => void = () => undefined;
    const submit = vi.fn(() => new Promise<boolean>((done) => { resolve = done; }));
    mountGuarded(form(submit));
    const email = screen.getByLabelText(/Email address/);
    fireEvent.change(email, { target: { value: 'first@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
    fireEvent.change(email, { target: { value: 'second@example.test' } });
    resolve(true);
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(unloadPrevented()).toBe(true);
    fireEvent.change(email, { target: { value: 'first@example.test' } });
    await waitFor(() => expect(unloadPrevented()).toBe(false));
  });
});
