import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlanTemplateEditDialog } from '@/components/owner/PlanTemplateEditDialog';

const template = {
  id: 'plan-1',
  name: 'Regional plan',
  status: 'draft',
  version: 1,
  features: {},
  parameters: {},
  pricing: { currency: 'USD', base_monthly: 150 },
  created_at: '',
  updated_at: '',
};

describe('PlanTemplateEditDialog currency contract', () => {
  it('labels and preserves the row currency when changing its price', () => {
    const onSave = vi.fn();
    render(
      <PlanTemplateEditDialog
        template={template}
        open
        onOpenChange={vi.fn()}
        onSave={onSave}
        isSaving={false}
      />,
    );

    expect(screen.getByText('Base Price (Monthly, USD)')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Base Price (Monthly, USD)'), {
      target: { value: '200' },
    });
    fireEvent.click(screen.getByText('Save Changes'));

    expect(onSave).toHaveBeenCalledWith('plan-1', {
      name: 'Regional plan',
      status: 'draft',
      pricing: { currency: 'USD', base_monthly: 200 },
    });
  });

  it('blocks price writes when the authoritative currency is absent', () => {
    render(
      <PlanTemplateEditDialog
        template={{ ...template, pricing: { base_monthly: 150 } }}
        open
        onOpenChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/no valid currency/i);
    expect(screen.getByText('Save Changes')).toHaveProperty('disabled', true);
  });
});
