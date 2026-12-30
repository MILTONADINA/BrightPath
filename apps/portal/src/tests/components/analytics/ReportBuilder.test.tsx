import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const rt = vi.hoisted(() => ({
  createTemplate: vi.fn(),
  isCreating: false,
}));

vi.mock('@/hooks/useReportTemplates', () => ({
  useReportTemplates: () => ({ createTemplate: rt.createTemplate, isCreating: rt.isCreating }),
}));

import { ReportBuilder } from '@/components/analytics/ReportBuilder';

beforeEach(() => {
  rt.createTemplate.mockReset();
  rt.isCreating = false;
});

describe('ReportBuilder', () => {
  it('renders the labelled template form with Finance as the default type and private by default', async () => {
    render(<ReportBuilder />);
    expect(screen.getByText('Build a reusable report template for your analytics needs')).toBeInTheDocument();
    expect(screen.getByLabelText(/Report Name/)).toBeRequired();
    expect(screen.getByLabelText('Description')).toHaveValue('');
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('Finance'));
    expect(screen.getByRole('switch')).not.toBeChecked();
  });

  it('submits the typed name, description, chosen type and visibility with empty configs', async () => {
    render(<ReportBuilder />);
    fireEvent.change(screen.getByLabelText(/Report Name/), { target: { value: 'Term attendance' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Per class' } });
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'Attendance' }));
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByRole('button', { name: 'Create Report Template' }));
    expect(rt.createTemplate).toHaveBeenCalledTimes(1);
    expect(rt.createTemplate).toHaveBeenCalledWith({
      name: 'Term attendance',
      description: 'Per class',
      report_type: 'attendance',
      is_public: true,
      query_config: {},
      visualization_config: {},
      filters: {},
    });
  });

  it('does not submit when the required report name is empty', () => {
    render(<ReportBuilder />);
    fireEvent.click(screen.getByRole('button', { name: 'Create Report Template' }));
    expect(rt.createTemplate).not.toHaveBeenCalled();
  });

  it('disables the submit button and shows progress while a template is being created', () => {
    rt.isCreating = true;
    render(<ReportBuilder />);
    expect(screen.getByRole('button', { name: 'Creating...' })).toBeDisabled();
  });
});
