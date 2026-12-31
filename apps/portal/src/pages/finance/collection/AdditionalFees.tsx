/** FR-019.j: additional fees recorded at the schools held, to approve or withdraw. */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { CollectionFailureNotice } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { actOnFeeAddition, listFeeAdditions, type FeeAddition } from './fee-addition-api';
import { useCollectionAction } from './use-collection-action';

function AdditionRow({ row, onChanged }: { row: FeeAddition; onChanged: () => void }) {
  const approve = useCollectionAction((intentId) => actOnFeeAddition(intentId, row.id, 'approve'));
  const withdraw = useCollectionAction((intentId) => actOnFeeAddition(intentId, row.id, 'withdraw'));
  const failure = approve.failure ?? withdraw.failure;
  const run = async (action: typeof approve) => {
    if (await action.execute()) onChanged();
  };
  return (
    <Box sx={{ mb: 1 }}>
      <Typography variant="body2">
        {`${row.new_fee_name} is additional to ${row.old_fee_name} (${row.status === 'approved' ? 'approved' : 'waiting for approval'}). ${row.reason}`}
      </Typography>
      {row.status === 'waiting' && !row.mine && (
        <Button size="small" sx={TARGET_SX} disabled={!approve.online || approve.phase === 'running'}
          onClick={() => void run(approve)}>
          Approve
        </Button>
      )}
      <Button size="small" sx={TARGET_SX} disabled={!withdraw.online || withdraw.phase === 'running'}
        onClick={() => void run(withdraw)}>
        Withdraw
      </Button>
      {failure && <CollectionFailureNotice failure={failure} />}
    </Box>
  );
}

export function AdditionalFees() {
  const additions = useQuery({
    queryKey: ['finance-collection', 'fee-additions'],
    queryFn: listFeeAdditions,
    retry: false,
  });
  if (!additions.data?.length) return null;
  return (
    <Box sx={{ my: 1 }}>
      <Typography variant="subtitle1" component="h3">Additional fees</Typography>
      {additions.data.map((row) => (
        <AdditionRow key={row.id} row={row} onChanged={() => void additions.refetch()} />
      ))}
    </Box>
  );
}
