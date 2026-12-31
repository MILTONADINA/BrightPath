/**
 * The suspensions in force for one tenant (FR-008b AC1/AC2): any of them can be
 * chosen for a lift, by an operator other than the one who suspended. No id is
 * typed. The server refuses the suspender again on submit.
 */
import { Alert, Button, List, ListItem, ListItemText } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { formatInstant, platformRefusalMessage } from './platform-lifecycle-shared';

export interface ChosenSuspension {
  id: string;
  subscriptionId: string;
}

interface SuspensionChoice {
  id: string;
  entitlement_keys: string[];
  effective_at: string;
  reason: string;
  lift_allowed: boolean;
}

export const suspensionsKey = (tenantId: string) => ['platform', 'operator-suspensions', tenantId];

export default function SuspensionList({
  tenantId,
  onLift,
}: {
  tenantId: string;
  onLift: (chosen: ChosenSuspension) => void;
}) {
  const list = useQuery({
    queryKey: suspensionsKey(tenantId),
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      const { data: subscription } = await backendApi.get<{ id: string } | null>(
        `/platform/tenants/${tenantId}/subscription`
      );
      if (!subscription) return { subscriptionId: '', items: [], truncated: false };
      const { data } = await backendApi.get<{ items: SuspensionChoice[]; truncated: boolean }>(
        `/platform/tenants/${tenantId}/subscriptions/${subscription.id}/suspensions`
      );
      return { subscriptionId: subscription.id, ...data };
    },
  });
  if (list.isLoading)
    return (
      <Alert severity="info" role="status">
        Loading suspensions…
      </Alert>
    );
  if (list.isError)
    return (
      <Alert severity="error" action={<Button onClick={() => void list.refetch()}>Retry</Button>}>
        {platformRefusalMessage(list.error)}
      </Alert>
    );
  const items = list.data?.items ?? [];
  if (!items.length)
    return <Alert severity="info">No suspension is in force for this tenant.</Alert>;
  return (
    <>
      {list.data?.truncated && (
        <Alert severity="warning">Only the newest {items.length} suspensions are listed.</Alert>
      )}
      <List aria-label="Suspensions in force" sx={{ width: '100%' }}>
        {items.map((item) => (
          <ListItem key={item.id} disableGutters divider sx={{ flexWrap: 'wrap', gap: 1 }}>
            <ListItemText
              primary={`${item.entitlement_keys.join(', ')} — effective ${formatInstant(item.effective_at)}`}
              secondary={
                item.lift_allowed
                  ? item.reason
                  : `${item.reason}. A second operator must lift this one.`
              }
            />
            {item.lift_allowed && (
              <Button
                aria-label={`Lift suspension: ${item.reason}`}
                onClick={() =>
                  onLift({ id: item.id, subscriptionId: list.data?.subscriptionId ?? '' })
                }
              >
                Lift
              </Button>
            )}
          </ListItem>
        ))}
      </List>
    </>
  );
}
