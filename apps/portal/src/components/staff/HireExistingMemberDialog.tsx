/**
 * Feature 17 D17-HIRE: pick a member of this school who has no staff record and
 * confirm. The server decides who may do this and asks for the second factor;
 * the app shell's step-up dialog handles that answer and the pick is kept.
 */
import { useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import { fetchStaffCandidates, hireExistingMember } from '@/lib/api/staff/hire';

const REFUSALS: Record<string, string> = {
  'AUTH.MFA.REQUIRED': 'Confirm your identity, then try again.',
  'STAFF.RECORD.ALREADY_EXISTS': 'This person already has a staff record.',
  'STAFF.RECORD.OTHER_SCHOOL':
    'This person is already a staff member of this institution and is moved by a transfer.',
  'STAFF.HIRE.NOT_AVAILABLE': 'This account cannot be hired here. Contact support.',
  'STAFF.HIRE.SELF_REFUSED': 'Another administrator of the school records your staff record.',
  'QUOTA.STAFF_LIMIT': 'The staff limit of this subscription is reached.',
  NOT_FOUND: 'This person is no longer a staff member of this school.',
};

function refusalText(error: unknown): string {
  const code = (error as { response?: { data?: { error?: { code?: string } } } })?.response?.data?.error?.code;
  return (code && REFUSALS[code]) || 'The staff record was not created. Try again.';
}

interface HireExistingMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolId: string;
}

export function HireExistingMemberDialog({ open, onOpenChange, schoolId }: HireExistingMemberDialogProps) {
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState('');
  // One key for one picked person, so a retry cannot make a second record.
  const intent = useRef({ userId: '', key: '' });
  const candidates = useInfiniteQuery({
    queryKey: ['staff-candidates', schoolId],
    queryFn: ({ pageParam }) => fetchStaffCandidates(schoolId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: open,
    staleTime: 0,
  });
  const members = candidates.data?.pages.flatMap((page) => page.items) ?? [];
  const close = () => {
    setPicked('');
    hire.reset();
    onOpenChange(false);
  };
  const hire = useMutation({
    mutationFn: (userId: string) => {
      if (intent.current.userId !== userId) intent.current = { userId, key: crypto.randomUUID() };
      return hireExistingMember(schoolId, userId, intent.current.key);
    },
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      void queryClient.invalidateQueries({ queryKey: ['staff-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['academic-staff-choices'] });
      void queryClient.invalidateQueries({ queryKey: ['staff-candidates', schoolId] });
      close();
    },
  });

  return (
    <Dialog open={open} onClose={close} aria-labelledby="hire-member-title" fullWidth maxWidth="sm">
      <DialogTitle id="hire-member-title">Add staff member</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          Choose a person who already has a staff role at this school. A staff record grants no access.
          To add someone new, invite them first.
        </DialogContentText>
        {candidates.isLoading && <CircularProgress aria-label="Loading members" />}
        {candidates.isError && (
          <Alert severity="error" action={<Button onClick={() => void candidates.refetch()}>Retry</Button>}>
            The member list is not available.
          </Alert>
        )}
        {candidates.isSuccess && members.length === 0 && (
          <DialogContentText>Every staff member of this school already has a staff record.</DialogContentText>
        )}
        <RadioGroup aria-label="Staff members without a staff record" value={picked} onChange={(e) => setPicked(e.target.value)}>
          {members.map((member) => (
            <FormControlLabel
              key={member.userId}
              value={member.userId}
              control={<Radio />}
              label={member.displayName}
              sx={{ minHeight: 48 }}
            />
          ))}
        </RadioGroup>
        {candidates.hasNextPage && (
          <Button onClick={() => void candidates.fetchNextPage()} disabled={candidates.isFetchingNextPage}>
            Show more
          </Button>
        )}
        {hire.isError && <Alert severity="warning" sx={{ mt: 2 }}>{refusalText(hire.error)}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={close} sx={{ minHeight: 48 }}>Cancel</Button>
        <Button
          variant="contained"
          sx={{ minHeight: 48 }}
          disabled={!picked || hire.isPending}
          onClick={() => hire.mutate(picked)}
        >
          Create staff record
        </Button>
      </DialogActions>
    </Dialog>
  );
}
