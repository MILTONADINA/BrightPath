import { useState } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface Refund {
    id: string;
    amount: number;
    currency: string;
    reason: string;
    status: 'pending' | 'approved' | 'processing' | 'completed' | 'rejected';
    created_at: string;
    student: { full_name: string };
    payment: { reference: string };
}

export function RefundsManager() {
    const [isCreating, setIsCreating] = useState(false);
    const { toast } = useToast();

    const { data: refunds, isLoading, refetch } = useQuery({
        queryKey: ['refunds'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('refunds')
                .select(`
          *,
          student:students(full_name),
          payment:payments(reference)
        `)
                .order('created_at', { ascending: false });

            if (error) throw error;
            return data as Refund[];
        },
    });

    const approveRefund = useMutation({
        mutationFn: async (refundId: string) => {
            const { error } = await supabase
                .from('refunds')
                .update({
                    status: 'approved',
                    approved_by: (await supabase.auth.getUser()).data.user?.id
                })
                .eq('id', refundId);

            if (error) throw error;
        },
        onSuccess: () => {
            toast({ title: 'Refund approved', description: 'The refund has been approved for processing.' });
            refetch();
        },
    });

    const rejectRefund = useMutation({
        mutationFn: async (refundId: string) => {
            const { error } = await supabase
                .from('refunds')
                .update({ status: 'rejected' })
                .eq('id', refundId);

            if (error) throw error;
        },
        onSuccess: () => {
            toast({ title: 'Refund rejected', description: 'The refund request has been rejected.' });
            refetch();
        },
    });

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
