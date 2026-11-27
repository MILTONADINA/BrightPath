import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlanSelector } from '@/components/platform/PlanSelector';
import { PlanFormDialog } from '@/components/platform/SubscriptionStatus';
import { useSubscriptionForm } from '@/hooks/useSubscriptionForm';

vi.mock('@/hooks/useSubscriptionManagement', () => ({
  useSubscriptionPlans: () => ({ data: [], isLoading: false }),
  useSubscriptionAddons: () => ({ data: [] }),
  useCreateSubscriptionPlan: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateSubscriptionPlan: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteSubscriptionPlan: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateAddon: () => ({ mutate: vi.fn(), isPending: false }),
}));

// FinanceSubscriptionCatalogService.listPlans returns this shape, without
// timestamps, class/teacher limits, features or is_active.
const plan = {
  id: 'plan-1', name: 'School Plan', code: 'SCHOOL', tier: 'starter',
  description: 'School catalogue', price_monthly: '50.00',
  price_annually: '500.00', currency: 'USD', max_students: 250, max_staff: 25,
};

describe('subscription catalogue contract', () => {
  it('renders backend student and staff limits without class or teacher limits', () => {
    render(<PlanSelector plans={[plan]} isLoading={false} onCreatePlan={vi.fn()}
      onEditPlan={vi.fn()} onDeletePlan={vi.fn()} />);
    expect(screen.getByText('Students:')).toBeInTheDocument();
    expect(screen.getByText('250')).toBeInTheDocument();
    expect(screen.getByText('Staff:')).toBeInTheDocument();
    expect(screen.getByText('25')).toBeInTheDocument();
    expect(screen.getByText('50.00/month (USD)')).toBeInTheDocument();
    expect(screen.queryByText('Classes:')).not.toBeInTheDocument();
    expect(screen.queryByText('Teachers:')).not.toBeInTheDocument();
  });

  it('populates editing from the catalogue wire fields with read-only supported limits', () => {
    const { result } = renderHook(() => useSubscriptionForm());
    act(() => result.current.openEditDialog(plan));
    expect(result.current.formData).toMatchObject({
      base_price: '50.00', currency: 'USD', max_students: '250', max_staff: '25',
    });
    render(<PlanFormDialog open={true} onOpenChange={vi.fn()} title="Edit plan"
      description="Update a plan" formData={result.current.formData}
      onFormDataChange={vi.fn()} onSubmit={vi.fn()} isPending={false}
      submitLabel="Update" pendingLabel="Updating" />);
    expect(screen.getByLabelText('Max Students')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Max Staff')).toHaveAttribute('readonly');
    expect(screen.queryByLabelText('Max Institutions')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Max Storage (GB)')).not.toBeInTheDocument();
  });
});
