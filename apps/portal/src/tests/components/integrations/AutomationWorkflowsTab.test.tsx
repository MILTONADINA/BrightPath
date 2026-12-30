import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createWorkflow = vi.fn();
const updateWorkflow = vi.fn();
const toggleWorkflow = vi.fn();
const deleteWorkflow = vi.fn();

const hookState: {
  workflows: Array<Record<string, unknown>> | undefined;
  isLoading: boolean;
  error: Error | null;
} = { workflows: undefined, isLoading: false, error: null };

vi.mock('@/hooks/useAutomationWorkflows', () => ({
  useAutomationWorkflows: () => ({
    workflows: hookState.workflows,
    isLoading: hookState.isLoading,
    error: hookState.error,
    createWorkflow,
    updateWorkflow,
    toggleWorkflow,
    deleteWorkflow,
  }),
}));

import { AutomationWorkflowsTab } from '@/components/integrations/AutomationWorkflowsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const enabledWorkflow = {
  id: 'w1',
  tenant_id: 't1',
  name: 'Notify on absence',
  description: 'Sends a message',
  trigger_type: 'event',
  trigger_config: {},
  actions: [],
  is_enabled: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  hookState.workflows = undefined;
  hookState.isLoading = false;
  hookState.error = null;
});

describe('AutomationWorkflowsTab', () => {
  it('shows "No automation workflows" when the list loads empty, with Create Workflow available', () => {
    hookState.workflows = [];
    const { getByText, getByRole, queryByText } = wrap(<AutomationWorkflowsTab />);
    expect(getByText('Automation Workflows')).toBeInTheDocument();
    expect(getByText('No automation workflows')).toBeInTheDocument();
    expect(getByRole('button', { name: /Create Workflow/ })).toBeInTheDocument();
    expect(queryByText('Failed to load automation workflows')).toBeNull();
  });

  it('shows "Loading workflows..." while the list loads', () => {
    hookState.isLoading = true;
    const { getByText, queryByText } = wrap(<AutomationWorkflowsTab />);
    expect(getByText('Loading workflows...')).toBeInTheDocument();
    expect(queryByText('No automation workflows')).toBeNull();
  });

  it('reads is_enabled (not is_active) to show the Active badge', () => {
    hookState.workflows = [enabledWorkflow];
    wrap(<AutomationWorkflowsTab />);
    expect(screen.getByText('Active')).toBeTruthy();
  });

  it('shows Inactive badge when is_enabled is false', () => {
    hookState.workflows = [{ ...enabledWorkflow, is_enabled: false }];
    wrap(<AutomationWorkflowsTab />);
    expect(screen.getByText('Inactive')).toBeTruthy();
  });

  it('renders query failure distinctly from a genuinely empty workflow list', () => {
    hookState.error = new Error('request failed');
    wrap(<AutomationWorkflowsTab />);
    expect(screen.getByText('Failed to load automation workflows')).toBeTruthy();
    expect(screen.queryByText('No automation workflows')).toBeNull();
  });

  it('does not render the non-existent execution_count field', () => {
    hookState.workflows = [enabledWorkflow];
    wrap(<AutomationWorkflowsTab />);
    expect(screen.queryByText(/Executed/)).toBeNull();
  });

  it('toggles a workflow with the canonical enabled payload', () => {
    hookState.workflows = [enabledWorkflow];
    const { container } = wrap(<AutomationWorkflowsTab />);
    const toggle = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    fireEvent.click(toggle);
    expect(toggleWorkflow).toHaveBeenCalledWith({ id: 'w1', enabled: false });
  });

  it('wires the delete button behind a confirmation dialog', () => {
    hookState.workflows = [enabledWorkflow];
    wrap(<AutomationWorkflowsTab />);
    fireEvent.click(screen.getByLabelText('Delete workflow'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(deleteWorkflow).toHaveBeenCalledWith('w1');
  });

  it('wires Create Workflow to createWorkflow', () => {
    wrap(<AutomationWorkflowsTab />);
    // Header trigger button opens the dialog.
    fireEvent.click(screen.getByRole('button', { name: /Create Workflow/i }));
    const nameInput = screen.getByLabelText('Name') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'New flow' } });
    // Both header + dialog submit share the name; the submit is the last one.
    const submitButtons = screen.getAllByRole('button', { name: /Create Workflow/i });
    fireEvent.click(submitButtons[submitButtons.length - 1]);
    expect(createWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'New flow', trigger_type: 'event', is_enabled: true })
    );
  });

  it('wires the edit (settings) button to updateWorkflow', () => {
    hookState.workflows = [enabledWorkflow];
    wrap(<AutomationWorkflowsTab />);
    fireEvent.click(screen.getByLabelText('Edit workflow'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(updateWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'w1', name: 'Notify on absence' })
    );
  });
});
