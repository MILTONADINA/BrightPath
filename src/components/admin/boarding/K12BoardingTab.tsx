/**
 * K-12 Boarding Management Tab
 * Complete implementation with dormitory management and exeat approval workflow
 */

import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import CheckIcon from "@mui/icons-material/Check";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
    useDormitories,
    useBedAllocations,
    useExeatRequests,
    useApproveExeat,
    useRejectExeat,
    Dormitory,
} from '@/hooks/useBoarding';
import { useAuth } from '@/contexts/AuthContext';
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
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { AddDormitoryDialog } from './AddDormitoryDialog';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { format } from 'date-fns';

interface ExeatRequest {
    id: string;
    student_id: string;
    start_date: string;
    end_date: string;
    reason: string;
    status: string;
    student?: {
        first_name: string;
        last_name: string;
        admission_number: string;
    };
}

export function K12BoardingTab() {
    const { user } = useAuth();
    
    // Dialog states
    const [addDormitoryOpen, setAddDormitoryOpen] = useState(false);
    const [editingDormitory, setEditingDormitory] = useState<Dormitory | null>(null);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [selectedExeat, setSelectedExeat] = useState<ExeatRequest | null>(null);
    const [rejectionReason, setRejectionReason] = useState('');

    // Data hooks
    const { data: dormitories, isLoading: dormitoriesLoading } = useDormitories();
    const { data: allocations } = useBedAllocations();
    const { data: exeatRequests, isLoading: exeatsLoading } = useExeatRequests('pending');
    
    // Mutations
    const approveMutation = useApproveExeat();
    const rejectMutation = useRejectExeat();

    // Calculate occupancy
    const getOccupancy = (dormId: string) => {
        const dormAllocations = allocations?.filter((a) => {
            // Check if allocation belongs to this dormitory via room
            return a.room?.dormitory_id === dormId;
        });
        return dormAllocations?.length || 0;
    };

    // Handlers
    const handleEditDormitory = (dormitory: Dormitory) => {
        setEditingDormitory(dormitory);
        setAddDormitoryOpen(true);
    };

    const handleCloseDormitoryDialog = () => {
        setAddDormitoryOpen(false);
        setEditingDormitory(null);
    };

    const handleApproveExeat = async (exeat: ExeatRequest) => {
        if (!user?.id) return;
        await approveMutation.mutateAsync({
            id: exeat.id,
            approved_by: user.id,
        });
    };

    const handleOpenRejectDialog = (exeat: ExeatRequest) => {
        setSelectedExeat(exeat);
        setRejectionReason('');
        setRejectDialogOpen(true);
    };

    const handleConfirmReject = async () => {
        if (!selectedExeat || !rejectionReason.trim()) return;
        await rejectMutation.mutateAsync({
            id: selectedExeat.id,
            rejection_reason: rejectionReason.trim(),
        });
        setRejectDialogOpen(false);
        setSelectedExeat(null);
        setRejectionReason('');
    };

    return (
        <div className="grid gap-6">
            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card className="p-6">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-primary/10 rounded-full">
                            <BusinessIcon className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <h3 className="text-sm font-medium text-muted-foreground">Total Dormitories</h3>
                            <p className="text-2xl font-bold">{dormitories?.length || 0}</p>
                        </div>
                    </div>
                </Card>
                <Card className="p-6">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-green-500/10 rounded-full">
                            <PeopleIcon className="h-6 w-6 text-green-600" />
                        </div>
                        <div>
                            <h3 className="text-sm font-medium text-muted-foreground">Occupied Beds</h3>
                            <p className="text-2xl font-bold">{allocations?.length || 0}</p>
                        </div>
                    </div>
                </Card>
                <Card className="p-6">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-yellow-500/10 rounded-full">
                            <DescriptionIcon className="h-6 w-6 text-yellow-600" />
                        </div>
                        <div>
                            <h3 className="text-sm font-medium text-muted-foreground">Pending Exeat Requests</h3>
                            <p className="text-2xl font-bold">{exeatRequests?.length || 0}</p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Dormitories List */}
            <Card className="p-6">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-semibold">Dormitories</h2>
                    <Button onClick={() => setAddDormitoryOpen(true)}>
                        <AddIcon className="h-4 w-4 mr-2" />
                        Add Dormitory
                    </Button>
                </div>

                {dormitoriesLoading ? (
                    <LoadingSpinner />
                ) : dormitories?.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                        <BusinessIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p className="mb-4">No dormitories created yet</p>
                        <Button variant="outline" onClick={() => setAddDormitoryOpen(true)}>
                            <AddIcon className="h-4 w-4 mr-2" />
                            Create First Dormitory
                        </Button>
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Name</TableHead>
                                <TableHead>Gender</TableHead>
                                <TableHead>Capacity</TableHead>
                                <TableHead>Occupied</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {dormitories?.map((dorm) => {
                                const occupied = getOccupancy(dorm.id);
                                const capacity = dorm.capacity || 0;
                                const isFull = capacity > 0 && occupied >= capacity;
                                
                                return (
                                    <TableRow key={dorm.id}>
                                        <TableCell className="font-medium">{dorm.name}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline">
                                                {dorm.gender === 'male' ? 'Boys' :
                                                 dorm.gender === 'female' ? 'Girls' :
                                                 dorm.gender === 'mixed' ? 'Mixed' : '-'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>{capacity || '-'}</TableCell>
                                        <TableCell>
                                            <Badge variant={isFull ? 'destructive' : 'secondary'}>
                                                {occupied}{capacity ? `/${capacity}` : ''}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={dorm.is_active ? 'default' : 'secondary'}>
                                                {dorm.is_active ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleEditDormitory(dorm)}
                                            >
                                                Edit
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                )}
            </Card>

            {/* Pending Exeat Requests */}
            <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">Pending Exeat Requests</h2>

                {exeatsLoading ? (
                    <LoadingSpinner />
                ) : exeatRequests?.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                        <DescriptionIcon className="h-10 w-10 mx-auto mb-2 opacity-50" />
                        <p>No pending exeat requests</p>
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Student</TableHead>
                                <TableHead>From</TableHead>
                                <TableHead>To</TableHead>
                                <TableHead>Reason</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {exeatRequests?.slice(0, 10).map((request) => {
                                const studentName = request.student
                                    ? `${request.student.first_name} ${request.student.last_name}`
                                    : 'Unknown Student';
                                    
                                return (
                                    <TableRow key={request.id}>
                                        <TableCell>
                                            <div>
                                                <p className="font-medium">{studentName}</p>
                                                <p className="text-sm text-muted-foreground">
                                                    {request.student?.admission_number}
                                                </p>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {format(new Date(request.start_date), 'MMM dd, yyyy')}
                                        </TableCell>
                                        <TableCell>
                                            {format(new Date(request.end_date), 'MMM dd, yyyy')}
                                        </TableCell>
                                        <TableCell className="max-w-xs truncate">
                                            {request.reason}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    size="sm"
                                                    variant="default"
                                                    onClick={() => handleApproveExeat(request)}
                                                    disabled={approveMutation.isPending}
                                                >
                                                    {approveMutation.isPending ? (
                                                        <CircularProgress className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <>
                                                            <CheckIcon className="h-4 w-4 mr-1" />
                                                            Approve
                                                        </>
                                                    )}
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="destructive"
                                                    onClick={() => handleOpenRejectDialog(request)}
                                                    disabled={rejectMutation.isPending}
                                                >
                                                    <CloseIcon className="h-4 w-4 mr-1" />
                                                    Deny
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                )}
            </Card>

            {/* Add/Edit Dormitory Dialog */}
            <AddDormitoryDialog
                open={addDormitoryOpen}
                onOpenChange={handleCloseDormitoryDialog}
                dormitory={editingDormitory}
            />

            {/* Reject Exeat Dialog */}
            <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Reject Exeat Request</AlertDialogTitle>
                        <AlertDialogDescription>
                            Please provide a reason for rejecting this exeat request.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="py-4">
                        <Label htmlFor="rejection-reason">Reason for Rejection *</Label>
                        <Textarea
                            id="rejection-reason"
                            placeholder="Enter the reason for rejection..."
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            rows={3}
                            className="mt-2"
                        />
                    </div>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleConfirmReject}
                            disabled={!rejectionReason.trim() || rejectMutation.isPending}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {rejectMutation.isPending ? 'Rejecting...' : 'Reject Request'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
