export function timelineQueryKey(tenantId: string) {
  return ['platform', 'tenant', tenantId, 'lifecycle'];
}
