// Feature 48 SL-5: the allocation dialog with the settlements and approved
// funds of this school read from the server. Connected-only, nothing is stored.

import { useCallback, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  listActiveRestrictedFunds,
  listAllocatableSettlements,
  type AllocatableSettlement,
} from '@/lib/api/fund-allocations';
import FundAllocationDialog from '../FundAllocationDialog';
import { ReadFailure, SettlementPicker } from './SettlementPicker';

interface Props {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  onPendingChange: (pending: boolean) => void;
}

export function AllocateFundWithPicker({ open, onClose, organizationId, onPendingChange }: Props) {
  const [pending, setPending] = useState(false);
  const report = useCallback(
    (value: boolean) => {
      setPending(value);
      onPendingChange(value);
    },
    [onPendingChange],
  );
  // The picked row is kept, so a re-read cannot take away a recorded outcome.
  const [picked, setPicked] = useState<AllocatableSettlement | null>(null);
  const settlements = useInfiniteQuery({
    queryKey: ['fund-allocation-settlements', organizationId],
    queryFn: ({ pageParam }) => listAllocatableSettlements(organizationId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    enabled: open,
    gcTime: 0,
  });
  const funds = useQuery({
    queryKey: ['fund-allocation-funds', organizationId],
    queryFn: () => listActiveRestrictedFunds(organizationId),
    enabled: open,
    gcTime: 0,
  });

  return (
    <FundAllocationDialog
      open={open}
      onClose={onClose}
      organizationId={organizationId}
      onAllocated={() => void settlements.refetch()}
      onCorrected={() => void settlements.refetch()}
      pending={pending}
      onPendingChange={report}
      settlement={
        picked && picked.settled_minor !== null
          ? {
              id: picked.settlement_id,
              contributionFamilyId: picked.contribution_family_id,
              settledMinor: picked.settled_minor,
              remainingMinor: picked.remaining_minor,
              currency: picked.currency,
            }
          : null
      }
      funds={
        funds.data?.map((fund) => ({
          id: fund.id,
          label: fund.name ?? fund.purpose_ref,
          version: String(fund.version),
          purposeRef: fund.purpose_ref,
          purposeLabel: fund.purpose_ref,
          currency: fund.currency,
        })) ?? null
      }
      picker={
        <>
          <SettlementPicker
            rows={settlements.data?.pages.flatMap((page) => page.data) ?? []}
            selectedId={settlements.data?.pages.some(page => page.data.some(row => row.settlement_id === picked?.settlement_id)) ? picked?.settlement_id ?? '' : ''}
            onPick={setPicked}
            disabled={pending}
            loading={settlements.isPending}
            error={settlements.error}
            onRetry={() => void settlements.refetch()}
            hasMore={!!settlements.hasNextPage}
            onMore={() => void settlements.fetchNextPage()}
          />
          {funds.error ? <ReadFailure error={funds.error} onRetry={() => void funds.refetch()} /> : null}
        </>
      }
    />
  );
}
