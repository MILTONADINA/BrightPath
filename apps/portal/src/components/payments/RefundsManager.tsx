import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useRefunds, useApproveRefund, useRejectRefund, useConfirmRefund } from '@/hooks/queries/usePayments';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/contexts/AuthContext';
import { Box } from "@mui/material";
import { canRunRefundTransition } from "./refund-transition-capabilities";
import { formatCurrency } from "@/lib/utils";

const REFUNDS_PAGE_SIZE = 25;

export function RefundsManager() {
    useToast();

    const {
        data: refunds,
        isLoading,
        isError,
        error,
        refetch,
        hasNextPage,
        fetchNextPage,
        isFetchingNextPage,
        loadMoreError,
        restartFromFirstPage,
        snapshotConflict,
    } = useRefunds({
        limit: REFUNDS_PAGE_SIZE,
    });
    // A failed load must NEVER collapse into "No refund requests": pending
    // refunds are money awaiting review. Only a response that actually arrived
    // (an array) can prove this page has zero rows.
    const loaded = Array.isArray(refunds);
    const approveMutation = useApproveRefund();
    const rejectMutation = useRejectRefund();
    const confirmMutation = useConfirmRefund();
    const { hasRole } = useAuth();
    const canApproveRefund = canRunRefundTransition("approve", hasRole);
    const canConfirmRefund = canRunRefundTransition("confirm", hasRole);

    const approveRefund = {
        mutate: (id: string) => approveMutation.mutate(id),
        isPending: approveMutation.isPending
    };

    const rejectRefund = {
        mutate: (id: string) => rejectMutation.mutate(id),
        isPending: rejectMutation.isPending
    };

    const getStatusBadge = (status: string) => {
        const variants: Record<string, { variant: 'secondary' | 'default' | 'destructive' | 'outline'; icon: typeof AccessTimeIcon; label: string }> = {
            pending: { variant: 'secondary', icon: AccessTimeIcon, label: 'Pending' },
            approved: { variant: 'default', icon: CheckCircleIcon, label: 'Approved' },
            requested: { variant: 'secondary', icon: AccessTimeIcon, label: 'Requested' },
            applied: { variant: 'default', icon: CheckCircleIcon, label: 'Applied' },
            processing: { variant: 'default', icon: AccessTimeIcon, label: 'Processing' },
            processed: { variant: 'default', icon: CheckCircleIcon, label: 'Processed' },
            completed: { variant: 'default', icon: CheckCircleIcon, label: 'Completed' },
            rejected: { variant: 'destructive', icon: CancelIcon, label: 'Rejected' },
        };

        const config = variants[status] || variants.pending;
        const Icon = config.icon;

        return (
            <Badge variant={config.variant} sx={{ gap: 0.5 }}>
                <Icon sx={{ height: 12, width: 12 }} />
                {config.label}
            </Badge>
        );
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Card>
                <CardHeader>
                    <CardTitle>Refund Management</CardTitle>
                    <CardDescription>Request, review and confirm ledger refunds</CardDescription>
                </CardHeader>
                <CardContent>
                    {snapshotConflict ? (
                        <Box role="alert" sx={{ textAlign: 'center', py: 4 }}>
                            <ErrorOutlineIcon sx={{ height: 48, width: 48, mx: 'auto', color: 'warning.main', mb: 2, display: 'block' }} />
                            <Box component="p" sx={{ fontWeight: 600 }}>Refund list changed while loading</Box>
                            <Box component="p" sx={{ mt: 1, mb: 2, color: 'text.secondary' }}>
                                Previously loaded refunds have been hidden because they no longer form one authoritative snapshot.
                            </Box>
                            <Button variant="outline" onClick={() => { void restartFromFirstPage(); }}>
                                Restart refund list
                            </Button>
                        </Box>
                    ) : isError ? (
                        <Box role="alert" sx={{ textAlign: 'center', py: 4 }}>
                            <ErrorOutlineIcon sx={{ height: 48, width: 48, mx: 'auto', color: 'error.main', mb: 2, display: 'block' }} />
                            <Box component="p" sx={{ fontWeight: 600 }}>Failed to load refund requests</Box>
                            <Box component="p" sx={{ mt: 1, mb: 2, color: 'text.secondary' }}>
                                {(error instanceof Error && error.message) || 'The refund list could not be loaded. Pending refunds may still be waiting for review.'}
                            </Box>
                            <Button variant="outline" onClick={() => { void refetch(); }}>Retry</Button>
                        </Box>
                    ) : isLoading || !loaded ? (
                        <Box sx={{ textAlign: 'center', py: 4 }}>
                            <Box sx={{ animation: 'spin 1s linear infinite', height: 32, width: 32, border: 4, borderColor: 'primary.main', borderTopColor: 'transparent', borderRadius: '50%', mx: 'auto' }} />
                            <Box component="p" sx={{ mt: 2, color: 'text.secondary' }}>Loading refunds...</Box>
                        </Box>
                    ) : refunds.length > 0 ? (
                        <Box sx={{ overflowX: 'auto' }}>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Student</TableHead>
                                        <TableHead>Payment Ref</TableHead>
                                        <TableHead>Amount</TableHead>
                                        <TableHead>Reason</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {refunds.map((refund) => (
                                        <TableRow key={refund.id}>
                                            <TableCell sx={{ fontWeight: 500 }}>{refund.student.full_name}</TableCell>
                                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{refund.payment.reference}</TableCell>
                                            <TableCell>
                                                {formatCurrency(refund.amount, refund.currency)}
                                            </TableCell>
                                            <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{refund.reason || '-'}</TableCell>
                                            <TableCell>{getStatusBadge(refund.status)}</TableCell>
                                            <TableCell>{new Date(refund.created_at).toLocaleDateString()}</TableCell>
                                            <TableCell>
                                                {refund.status === 'pending' && canApproveRefund && (
                                                    <Box sx={{ display: 'flex', gap: 1 }}>
                                                        <Button
                                                            size="sm"
                                                            variant="default"
                                                            onClick={() => approveRefund.mutate(refund.id)}
                                                            disabled={approveRefund.isPending}
                                                        >
                                                            <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                                            Approve
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            variant="destructive"
                                                            onClick={() => rejectRefund.mutate(refund.id)}
                                                            disabled={rejectRefund.isPending}
                                                        >
                                                            <CancelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                                            Reject
                                                        </Button>
                                                    </Box>
                                                )}
                                                {refund.status === 'pending' && !canApproveRefund && canConfirmRefund && (
                                                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                                        Awaiting approval by an administrator or principal
                                                    </Box>
                                                )}
                                                {refund.status === 'approved' && canConfirmRefund && (
                                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => confirmMutation.mutate(refund.id)}
                                                            disabled={confirmMutation.isPending}
                                                        >
                                                            <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                                            Confirm applied
                                                        </Button>
                                                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                                            Confirms only a refund the ledger already applied; it cannot approve one.
                                                        </Box>
                                                    </Box>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Box>
                    ) : (
                        <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                            <AttachMoneyIcon sx={{ height: 48, width: 48, mx: 'auto', opacity: 0.5, mb: 2 }} />
                            <p>No refund requests</p>
                        </Box>
                    )}
                    {!snapshotConflict && !isLoading && loadMoreError ? (
                        <Box
                            role="alert"
                            sx={{
                                alignItems: 'center',
                                bgcolor: 'error.lighter',
                                borderRadius: 1,
                                color: 'error.main',
                                display: 'flex',
                                gap: 2,
                                justifyContent: 'space-between',
                                mt: 2,
                                p: 2,
                            }}
                        >
                            <Box component="span">Could not load older refunds. The refunds already loaded are still available.</Box>
                            <Button
                                variant="outline"
                                onClick={() => { void fetchNextPage(); }}
                                disabled={isFetchingNextPage}
                            >
                                {isFetchingNextPage ? 'Retrying…' : 'Retry loading older refunds'}
                            </Button>
                        </Box>
                    ) : !snapshotConflict && !isLoading && hasNextPage ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
                            <Button
                                variant="outline"
                                onClick={() => { void fetchNextPage(); }}
                                disabled={isFetchingNextPage}
                            >
                                {isFetchingNextPage ? 'Loading older refunds…' : 'Load older refunds'}
                            </Button>
                        </Box>
                    ) : null}
                </CardContent>
            </Card>
        </Box>
    );
}
