import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import PurchasesPage from './PurchasesPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

describe('J109/J110', () => {
  it('AC1 opens from the menu and sends a picked supplier and decimal text', async () => {
    const add = vi.fn();
    addBoundScreenNavItems(add, (path) => path === '/finance/purchases');
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ href: '/finance/purchases' }));
    expect(NAV_OPERATION_BINDINGS['/finance/purchases']).toBe('BP-FIN-VIEW-001');
    api.get.mockResolvedValue({ data: { suppliers: [{ id: 's', name: 'Shop' }], currencies: ['KES'], requests: [], preparer: true } });
    api.post.mockResolvedValue({ data: {} });
    render(<PurchasesPage />);
    fireEvent.change(await screen.findByLabelText('Supplier'), { target: { value: 's' } });
    fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'KES' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Books' } });
    fireEvent.change(screen.getByLabelText('Unit price'), { target: { value: '12.30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/finance/purchases', {
      intent_id: expect.any(String), currency: 'KES', lines: [{ supplier_id: 's', description: 'Books', amount: '12.30', quantity: 1 }],
    }, expect.objectContaining({ headers: { 'Idempotency-Key': expect.any(String) } })));
  });
});
