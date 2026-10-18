import type { TenantCRM } from '@/lib/api/platform';
import { useRef, useState } from 'react';

export const TENANT_CRM_TAGS = [
  'high-value',
  'needs-attention',
  'upsell-opportunity',
  'at-risk',
  'trial',
  'partner',
  'vip',
];

export function tenantCrmStatusColor(
  status: TenantCRM['status'],
): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' {
  switch (status) {
    case 'prospect':
    case 'enterprise':
      return 'secondary';
    case 'customer':
      return 'success';
    case 'churned':
      return 'destructive';
    default:
      return 'outline';
  }
}

export function useQueuedTenantCrmSave(
  saveTenant: (tenant: TenantCRM) => Promise<unknown>,
) {
  const [selectedTenant, setSelectedTenant] = useState<TenantCRM | null>(null);
  const [saveError, setSaveError] = useState<Error | null>(null);
  const selectedTenantRef = useRef<TenantCRM | null>(null);
  const confirmedTenantRef = useRef<TenantCRM | null>(null);
  const editVersionRef = useRef(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const selectTenant = (tenant: TenantCRM) => {
    editVersionRef.current += 1;
    selectedTenantRef.current = tenant;
    confirmedTenantRef.current = tenant;
    setSaveError(null);
    setSelectedTenant(tenant);
  };

  const updateSelectedTenant = (update: (tenant: TenantCRM) => TenantCRM) => {
    const current = selectedTenantRef.current;
    if (!current) return;
    const updated = update(current);
    const version = ++editVersionRef.current;
    selectedTenantRef.current = updated;
    setSelectedTenant(updated);
    setSaveError(null);
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      try {
        await saveTenant(updated);
        if (selectedTenantRef.current?.id === updated.id) confirmedTenantRef.current = updated;
        if (editVersionRef.current === version) setSaveError(null);
      } catch (cause) {
        if (selectedTenantRef.current?.id !== updated.id) return;
        setSaveError(cause instanceof Error ? cause : new Error('Tenant CRM save failed'));
        if (editVersionRef.current === version) {
          selectedTenantRef.current = confirmedTenantRef.current;
          setSelectedTenant(confirmedTenantRef.current);
        }
      }
    });
  };

  return { selectedTenant, saveError, selectTenant, updateSelectedTenant };
}
