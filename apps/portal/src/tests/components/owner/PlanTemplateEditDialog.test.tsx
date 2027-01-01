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
      currency: 'USD',
      pricing: { currency: 'USD', base_monthly_minor: '20000' },
    });
  });

  it('J111: edits a TND price with its three decimals and sends integer millimes', () => {
    const onSave = vi.fn();
    render(
      <PlanTemplateEditDialog
        template={{ ...template, currency: 'TND', pricing: { base_monthly_minor: '2250765' } }}
        open onOpenChange={vi.fn()} onSave={onSave} isSaving={false}
      />,
    );
    const price = screen.getByLabelText('Base Price (Monthly, TND)') as HTMLInputElement;
    expect(price.value).toBe('2250.765');
    fireEvent.change(price, { target: { value: '1.2345' } });
    expect(screen.getByText('Save Changes')).toHaveProperty('disabled', true);
    fireEvent.change(price, { target: { value: '1.235' } });
    fireEvent.click(screen.getByText('Save Changes'));
    expect(onSave).toHaveBeenCalledWith('plan-1', {
      name: 'Regional plan', status: 'draft', currency: 'TND',
      pricing: { base_monthly_minor: '1235' },
    });
  });

  it('J111: a change that leaves the price alone does not send it', () => {
    const onSave = vi.fn();
    render(
      <PlanTemplateEditDialog template={template} open onOpenChange={vi.fn()} onSave={onSave} isSaving={false} />,
    );
    fireEvent.click(screen.getByText('Save Changes'));
    expect(onSave).toHaveBeenCalledWith('plan-1', { name: 'Regional plan', status: 'draft' });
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
