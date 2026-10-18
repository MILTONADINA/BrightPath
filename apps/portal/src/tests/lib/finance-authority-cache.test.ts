import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { clearFinanceAuthorityQueries } from '@/lib/finance-authority-cache';

describe('finance authority cache eviction', () => {
  it('evicts every derived snapshot when the server-only authority changes', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['finance-summary', 'tenant-1'], { total: '1.00' });
    queryClient.setQueryData(['finance-stats', 'tenant-1'], { total: '1.00' });
    queryClient.setQueryData(['child-payments', 'student-1', 'tenant-1'], [{ id: 'payment-1' }]);
    queryClient.setQueryData(['student-statement', 'student-1'], { total: '1.00' });
    queryClient.setQueryData(['subscription-invoices', 'tenant-1'], [{ id: 'invoice-1' }]);
    queryClient.setQueryData(['households', 'tenant-1'], [{ id: 'household-1' }]);
    queryClient.setQueryData(['message-templates', 'tenant-1', 'fee'], [{ id: 'template-1' }]);
    queryClient.setQueryData(['organization-institutions', 'organization-1'], [{ id: 'school-1' }]);
    queryClient.setQueryData(['available-tenants', 'organization-1'], [{ id: 'tenant-1' }]);
    queryClient.setQueryData(['students', 'tenant-1'], [{ id: 'student-1' }]);
    queryClient.setQueryData(['unrelated-derived-data'], { value: 'also scoped' });
    queryClient.getMutationCache().build(queryClient, {
      mutationKey: ['authority-sensitive-mutation'],
      mutationFn: async () => ({ secret: 'mutation-result' }),
    });

    clearFinanceAuthorityQueries(queryClient);

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
  });
});
