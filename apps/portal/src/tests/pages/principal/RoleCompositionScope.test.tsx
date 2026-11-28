import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'org-a' }) }));

import { RoleCompositionScopeView } from '@/pages/principal/RoleCompositionScope';
import { delegableOnly } from '@/pages/principal/RoleCompositionScope.helpers';

const options = {
  organization_id: 'org-a',
  scope_kind: 'SCHOOL' as const,
  operations: ['access.grant.read', 'access.exit.fence'],
  authority_stamp: 'a'.repeat(64),
};

describe('RoleCompositionScope (FR-007, FR-008)', () => {
  it('shows the exact school scope and only the delegable operations', () => {
    render(<RoleCompositionScopeView options={options} onSubmit={vi.fn()} />);
    expect(screen.getByText(/this school only \(org-a\)/)).toBeInTheDocument();
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.queryByText(/tenant_grant/)).not.toBeInTheDocument();
  });

  it('drops any operation the server did not offer before submitting', () => {
    expect(delegableOnly({ name: 'x', operations: ['access.grant.read', 'access.tenant_grant.issue'], forbiddenPurposes: [] }, options.operations))
      .toEqual({ name: 'x', operations: ['access.grant.read'], forbiddenPurposes: [] });
  });

  it('shows denials as rows and submits them with the selected operations', () => {
    const onSubmit = vi.fn();
    render(<RoleCompositionScopeView options={options} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Role name'), { target: { value: 'Pastoral lead' } });
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    fireEvent.change(screen.getByLabelText('Forbidden purposes (comma separated)'), { target: { value: 'learner_safeguarding' } });
    expect(screen.getByText('Denied purpose: learner_safeguarding')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Save role'));
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Pastoral lead', operations: ['access.grant.read'], forbiddenPurposes: ['learner_safeguarding'] });
  });

  it('offers nothing when the actor cannot delegate here', () => {
    render(<RoleCompositionScopeView options={{ ...options, operations: [] }} onSubmit={vi.fn()} />);
    expect(screen.getByText('You have no access you are allowed to delegate here.')).toBeInTheDocument();
  });
});
