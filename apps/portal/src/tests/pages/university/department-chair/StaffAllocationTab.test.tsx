import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'org-1', hasRole: () => true }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="section-select" value={value} onChange={(e) => onValueChange(e.target.value)}>
      {children}
    </select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

import { StaffAllocationTab } from '@/pages/university/department-chair/StaffAllocationTab';

const staff = [{ id: 's1', user_id: 'lect-1', users: { email: 'jane@uni.edu' } }];
const courses = [
  { id: 'c1', name: 'Mathematics', code: 'MTH101', course_sections: [{ id: 'sec-1', section_number: 'A' }] },
];

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const renderTab = (ui: JSX.Element) => render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);

describe('StaffAllocationTab', () => {
  it('assigns the selected section to the staff member', () => {
    const onAssign = vi.fn();
    const { getByTestId, getByText } = renderTab(
      <StaffAllocationTab staffMembers={staff as any} courses={courses as any} onAssign={onAssign} />,
    );

    // Assign button is disabled until a section is chosen.
    const assignBtn = getByText('Assign').closest('button')!;
    expect(assignBtn.disabled).toBe(true);

    // Pick a section, then assign.
    fireEvent.change(getByTestId('section-select'), { target: { value: 'sec-1' } });
    expect(assignBtn.disabled).toBe(false);
    fireEvent.click(assignBtn);

    // Mutation receives the section id and the staff member's user_id.
    expect(onAssign).toHaveBeenCalledWith('sec-1', 'lect-1');
  });

  it('shows the empty state when there are no staff members', () => {
    const onAssign = vi.fn();
    const { getByText } = renderTab(
      <StaffAllocationTab staffMembers={[]} courses={courses as any} onAssign={onAssign} />,
    );
    expect(getByText('No staff members in department')).toBeTruthy();
    expect(getByText('Staff membership is managed from the university staff directory.')).toBeTruthy();
    expect(document.body.textContent).not.toContain('Add Staff Member');
  });
});
