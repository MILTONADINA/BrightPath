import { useState } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useRefunds, useApproveRefund, useRejectRefund } from '@/hooks/queries/usePayments';
import type { Refund } from '@/lib/api/financial';


export function RefundsManager() {
    const [isCreating, setIsCreating] = useState(false);
    const { toast } = useToast();

    const { data: refunds, isLoading } = useRefunds();
    const approveMutation = useApproveRefund();
    const rejectMutation = useRejectRefund();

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
            processing: { variant: 'default', icon: AccessTimeIcon, label: 'Processing' },
            completed: { variant: 'default', icon: CheckCircleIcon, label: 'Completed' },
            rejected: { variant: 'destructive', icon: CancelIcon, label: 'Rejected' },
        };

        const config = variants[status] || variants.pending;
        const Icon = config.icon;

        return (
            <Badge variant={config.variant} className="gap-1">
                <Icon className="h-3 w-3" />
                {config.label}
            </Badge>
        );
    };

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Refund Management</CardTitle>
                    <CardDescription>Process and track refund requests</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="text-center py-8">
                            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
                            <p className="mt-4 text-muted-foreground">Loading refunds...</p>
                        </div>
                    ) : refunds && refunds.length > 0 ? (
                        <div className="overflow-x-auto">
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
                                            <TableCell className="font-medium">{refund.student.full_name}</TableCell>
                                            <TableCell className="font-mono text-sm">{refund.payment.reference}</TableCell>
                                            <TableCell>
                                                {refund.currency} {refund.amount.toFixed(2)}
                                            </TableCell>
                                            <TableCell className="max-w-xs truncate">{refund.reason || '-'}</TableCell>
                                            <TableCell>{getStatusBadge(refund.status)}</TableCell>
                                            <TableCell>{new Date(refund.created_at).toLocaleDateString()}</TableCell>
                                            <TableCell>
                                                {refund.status === 'pending' && (
                                                    <div className="flex gap-2">
                                                        <Button
                                                            size="sm"
                                                            variant="default"
                                                            onClick={() => approveRefund.mutate(refund.id)}
                                                            disabled={approveRefund.isPending}
                                                        >
                                                            <CheckCircleIcon className="h-3 w-3 mr-1" />
                                                            Approve
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            variant="destructive"
                                                            onClick={() => rejectRefund.mutate(refund.id)}
                                                            disabled={rejectRefund.isPending}
                                                        >
                                                            <CancelIcon className="h-3 w-3 mr-1" />
                                                            Reject
                                                        </Button>
                                                    </div>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="text-center py-8 text-muted-foreground">
                            <AttachMoneyIcon className="h-12 w-12 mx-auto opacity-50 mb-4" />
                            <p>No refund requests</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
