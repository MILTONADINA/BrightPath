import Box from "@mui/material/Box";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import type { ExeatRequest } from '@/hooks/useBoarding';
import { format } from 'date-fns';

type ExeatStudent = NonNullable<ExeatRequest['students']> & {
  admission_number?: string;
};

function formatExeatDate(value: string | null | undefined): string {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : format(date, 'MMM dd, yyyy');
}

interface ExeatRequestsSectionProps {
  exeatRequests: ExeatRequest[] | undefined;
  isLoading: boolean;
  onApprove: (exeat: ExeatRequest) => void;
  onOpenRejectDialog: (exeat: ExeatRequest) => void;
  approvePending: boolean;
  rejectPending: boolean;
  rejectDialogOpen: boolean;
  setRejectDialogOpen: (open: boolean) => void;
  rejectionReason: string;
  setRejectionReason: (reason: string) => void;
  onConfirmReject: () => void;
}

export function ExeatRequestsSection({
  exeatRequests,
  isLoading,
  onApprove,
  onOpenRejectDialog,
  approvePending,
  rejectPending,
  rejectDialogOpen,
  setRejectDialogOpen,
  rejectionReason,
  setRejectionReason,
  onConfirmReject,
}: ExeatRequestsSectionProps) {
  return (
    <>
      <Card sx={{ p: 3 }}>
        <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2 }}>Pending Exeat Requests</Box>

        {isLoading ? (
          <LoadingSpinner />
        ) : exeatRequests?.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <DescriptionIcon sx={{ height: 40, width: 40, mx: 'auto', mb: 1, opacity: 0.5 }} />
            <Box component="p">No pending exeat requests</Box>
          </Box>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exeatRequests?.map((request) => {
                const student = request.students as ExeatStudent | undefined;
                const studentName = student
                  ? `${student.first_name} ${student.last_name}`
                  : 'Unknown Student';

                return (
                  <TableRow key={request.id}>
                    <TableCell>
                      <Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{studentName}</Box>
                        {student?.admission_number && (
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {student.admission_number}
                          </Box>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      {formatExeatDate(request.departure_date)}
                    </TableCell>
                    <TableCell>
                      {formatExeatDate(request.expected_return_date)}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {request.reason}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => onApprove(request)}
                          disabled={approvePending}
                        >
                          {approvePending ? (
                            <CircularProgress size={16} />
                          ) : (
                            <>
                              <CheckIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                              Approve
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => onOpenRejectDialog(request)}
                          disabled={rejectPending}
                        >
                          <CloseIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                          Deny
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Reject Exeat Dialog */}
      <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Exeat Request</AlertDialogTitle>
            <AlertDialogDescription>
              Please provide a reason for rejecting this exeat request.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Box sx={{ py: 2 }}>
            <Label htmlFor="rejection-reason">Reason for Rejection *</Label>
            {/* Textarea maps onto a MUI OutlinedInput with its own fixed `sx`;
                it takes native textarea attributes only, so the spacing lives
                on a real Box around it. */}
            <Box sx={{ mt: 1 }}>
              <Textarea
                id="rejection-reason"
                placeholder="Enter the reason for rejection..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={3}
              />
            </Box>
          </Box>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={onConfirmReject}
              disabled={!rejectionReason.trim() || rejectPending}
              color="error"
            >
              {rejectPending ? 'Rejecting...' : 'Reject Request'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
