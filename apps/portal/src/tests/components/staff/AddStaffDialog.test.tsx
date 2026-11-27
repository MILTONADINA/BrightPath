import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'fs';
import path from 'path';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

/**
 * O-21-2 / DC-3, FR-019 / FR-020: Add Staff no longer creates a role-string
 * account with an invitation. It sends nothing itself and hands the admin to
 * the identity invitations page, the only issue surface.
 */

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});

const legacy = vi.hoisted(() => ({
  resendInvitation: vi.fn(),
  cancelInvitation: vi.fn(),
}));
vi.mock('@/lib/api/invitations', () => legacy);

const staffApi = vi.hoisted(() => ({ fetchPendingInvitations: vi.fn(), createStaff: vi.fn() }));
vi.mock('@/lib/api/staff', () => staffApi);

import { AddStaffDialog, ADD_STAFF_IDENTITY_COPY } from '@/components/staff/AddStaffDialog';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('AddStaffDialog (identity invitation hand-off)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when closed', () => {
    wrap(<AddStaffDialog open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('explains that staff join by accepting an identity invitation', () => {
    wrap(<AddStaffDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Add Staff Member')).toBeInTheDocument();
    expect(screen.getByText(ADD_STAFF_IDENTITY_COPY)).toBeInTheDocument();
  });

  it('Invite staff closes the dialog and opens /identity/invitations without sending anything', () => {
    const onOpenChange = vi.fn();
    wrap(<AddStaffDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Invite staff' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mocks.navigate).toHaveBeenCalledWith('/identity/invitations');
    expect(staffApi.createStaff).not.toHaveBeenCalled();
    expect(legacy.resendInvitation).not.toHaveBeenCalled();
    expect(legacy.cancelInvitation).not.toHaveBeenCalled();
  });

  it('Cancel closes the dialog without navigating', () => {
    const onOpenChange = vi.fn();
    wrap(<AddStaffDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('the component source calls no legacy invitation or staff-create client', () => {
    const file = path.resolve(__dirname, '../../../components/staff/AddStaffDialog.tsx');
    const text = readFileSync(file, 'utf8');
    expect(text).not.toMatch(/@\/lib\/api\/invitations/);
    expect(text).not.toMatch(/useCreateStaff|createStaff/);
  });
});
