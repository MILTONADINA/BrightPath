/**
 * K-12 Boarding Management Tab
 * Complete implementation with dormitory management and exeat approval workflow
 */

import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import BusinessIcon from "@mui/icons-material/Business";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
    useDormitories,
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
import { Badge } from '@/components/ui/badge';
import { AddDormitoryDialog } from './AddDormitoryDialog';
import { ExeatRequestsSection } from './ExeatRequestsSection';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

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
    const { data: exeatRequests, isLoading: exeatsLoading } = useExeatRequests({ status: 'pending' });
    
    // Mutations
    const approveMutation = useApproveExeat();
    const rejectMutation = useRejectExeat();

    type DormitoryWithOccupiedCount = Dormitory & {
        _count?: { bed_allocations?: number };
    };
    const getOccupancy = (dormitory: DormitoryWithOccupiedCount) =>
        dormitory._count?.bed_allocations ?? 0;
    const occupiedBeds = dormitories?.reduce(
        (total, dormitory) => total + getOccupancy(dormitory),
        0,
    ) ?? 0;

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
        await approveMutation.mutateAsync(exeat.id);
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
            reason: rejectionReason.trim(),
        });
        setRejectDialogOpen(false);
        setSelectedExeat(null);
        setRejectionReason('');
    };

    return (
        <Box sx={{ display: 'grid', gap: 3 }}>
            {/* Stats Cards */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
                <Card sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ p: 1.5, bgcolor: 'primary.main', opacity: 0.1, borderRadius: '50%' }}>
                            <BusinessIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
                        </Box>
                        <Box>
                            <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Dormitories</Box>
                            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{dormitories?.length || 0}</Box>
                        </Box>
                    </Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ p: 1.5, bgcolor: 'success.main', opacity: 0.1, borderRadius: '50%' }}>
                            <PeopleIcon sx={{ height: 24, width: 24, color: 'success.main' }} />
                        </Box>
                        <Box>
                            <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Occupied Beds</Box>
                            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{occupiedBeds}</Box>
                        </Box>
                    </Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ p: 1.5, bgcolor: 'warning.main', opacity: 0.1, borderRadius: '50%' }}>
                            <DescriptionIcon sx={{ height: 24, width: 24, color: 'warning.main' }} />
                        </Box>
                        <Box>
                            <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Pending Exeat Requests</Box>
                            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{exeatRequests?.length || 0}</Box>
                        </Box>
                    </Box>
                </Card>
            </Box>

            {/* Dormitories List */}
            <Card sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Dormitories</Box>
                    <Button onClick={() => setAddDormitoryOpen(true)}>
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Add Dormitory
                    </Button>
                </Box>

                {dormitoriesLoading ? (
                    <LoadingSpinner />
                ) : dormitories?.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                        <BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                        <Box component="p" sx={{ mb: 2 }}>No dormitories created yet</Box>
                        <Button variant="outline" onClick={() => setAddDormitoryOpen(true)}>
                            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                            Create First Dormitory
                        </Button>
                    </Box>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Name</TableHead>
                                <TableHead>Gender</TableHead>
                                <TableHead>Capacity</TableHead>
                                <TableHead>Occupied</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {dormitories?.map((dorm) => {
                                const occupied = getOccupancy(dorm);
                                const capacity = dorm.capacity || 0;
                                const isFull = capacity > 0 && occupied >= capacity;
                                
                                return (
                                    <TableRow key={dorm.id}>
                                        <TableCell sx={{ fontWeight: 500 }}>{dorm.name}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline">
                                                {dorm.gender_restriction === 'male' ? 'Boys' :
                                                 dorm.gender_restriction === 'female' ? 'Girls' :
                                                 dorm.gender_restriction === 'mixed' ? 'Mixed' : '-'}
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
                                        <TableCell sx={{ textAlign: 'right' }}>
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

            {/* Pending Exeat Requests + Reject Dialog */}
            <ExeatRequestsSection
                exeatRequests={exeatRequests}
                isLoading={exeatsLoading}
                onApprove={handleApproveExeat}
                onOpenRejectDialog={handleOpenRejectDialog}
                approvePending={approveMutation.isPending}
                rejectPending={rejectMutation.isPending}
                rejectDialogOpen={rejectDialogOpen}
                setRejectDialogOpen={setRejectDialogOpen}
                rejectionReason={rejectionReason}
                setRejectionReason={setRejectionReason}
                onConfirmReject={handleConfirmReject}
            />

            {/* Add/Edit Dormitory Dialog */}
            <AddDormitoryDialog
                open={addDormitoryOpen}
                onOpenChange={handleCloseDormitoryDialog}
                dormitory={editingDormitory ? Object.assign({}, editingDormitory, {
                    gender: editingDormitory.gender_restriction,
                }) : null}
            />
        </Box>
    );
}
