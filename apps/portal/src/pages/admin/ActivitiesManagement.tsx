/**
 * Activities Management Page
 * Complete implementation for managing extra-curricular activities
 */

import { useState, useMemo } from 'react';
import AddIcon from "@mui/icons-material/Add";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import {
    useActivities,
    useActivityParticipation,
    useDeleteActivity,
    useUnenrollFromActivity,
    Activity,
} from '@/hooks/useActivities';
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
import { CreateActivityDialog } from '@/components/activities/CreateActivityDialog';
import { EnrollStudentDialog } from '@/components/activities/EnrollStudentDialog';
import Box from "@mui/material/Box";
import { ActivitiesTable, ParticipantsPanel } from './ActivitiesTable';

export default function ActivitiesManagementPage() {
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
    const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);
    const [selectedActivityId, setSelectedActivityId] = useState<string>('');
    const [selectedActivityName, setSelectedActivityName] = useState<string>('');
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [activityToDelete, setActivityToDelete] = useState<Activity | null>(null);
    const [participantToRemove, setParticipantToRemove] = useState<{ id: string; name: string } | null>(null);

    const { data: activities, isLoading: activitiesLoading } = useActivities();
    const { data: participation, isLoading: participationLoading } = useActivityParticipation(selectedActivityId || undefined);
    const deleteActivityMutation = useDeleteActivity();
    const unenrollMutation = useUnenrollFromActivity();

    const stats = useMemo(() => {
        if (!Array.isArray(activities)) return { total: 0, sports: 0, clubs: 0, totalParticipants: 0 };
        // `a.participants?.[0]?.count` was a Supabase `select('participants(count)')`
        // shape the NestJS endpoint has never emitted. No `participants` member
        // exists on Activity, so the optional chain was undefined on every row
        // and this tile read 0 for every school. The server DOES send the
        // aggregate — activities-core.service.ts includes
        // `_count.activity_participation` filtered to `status: 'active'`.
        const totalParticipants = activities.reduce(
            (sum, a) => sum + (a._count?.activity_participation ?? 0),
            0,
        );
        return {
            total: activities.length,
            sports: activities.filter((a) => a.activity_type === 'sports').length,
            clubs: activities.filter((a) => a.activity_type === 'club').length,
            totalParticipants,
        };
    }, [activities]);

    const handleEditActivity = (activity: Activity) => { setEditingActivity(activity); setCreateDialogOpen(true); };
    const handleDeleteActivity = (activity: Activity) => { setActivityToDelete(activity); setDeleteDialogOpen(true); };
    const confirmDeleteActivity = async () => {
        if (activityToDelete) {
            await deleteActivityMutation.mutateAsync(activityToDelete.id);
            setDeleteDialogOpen(false); setActivityToDelete(null);
            if (selectedActivityId === activityToDelete.id) setSelectedActivityId('');
        }
    };
    const handleViewParticipants = (activity: Activity) => { setSelectedActivityId(activity.id); setSelectedActivityName(activity.activity_name); };
    const handleEnrollStudent = () => { if (selectedActivityId && selectedActivityName) setEnrollDialogOpen(true); };
    const handleRemoveParticipant = (participantId: string, studentName: string) => { setParticipantToRemove({ id: participantId, name: studentName }); };
    const confirmRemoveParticipant = async () => { if (participantToRemove) { await unenrollMutation.mutateAsync(participantToRemove.id); setParticipantToRemove(null); } };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Extra-Curricular Activities"
                description="Manage clubs, sports, and student activities"
                action={<Button onClick={() => setCreateDialogOpen(true)}><AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Create Activity</Button>}
            />

            {/* Stats */}
            <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
                <Card sx={{ p: 3 }}><Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Activities</Box><Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{stats.total}</Box></Card>
                <Card sx={{ p: 3 }}><Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Sports</Box><Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{stats.sports}</Box></Card>
                <Card sx={{ p: 3 }}><Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Clubs</Box><Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{stats.clubs}</Box></Card>
                <Card sx={{ p: 3 }}><Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Participants</Box><Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{stats.totalParticipants}</Box></Card>
            </Box>

            <ActivitiesTable
                activities={activities}
                isLoading={activitiesLoading}
                selectedActivityId={selectedActivityId}
                onCreateClick={() => setCreateDialogOpen(true)}
                onEditActivity={handleEditActivity}
                onDeleteActivity={handleDeleteActivity}
                onViewParticipants={handleViewParticipants}
            />

            {selectedActivityId && (
                <ParticipantsPanel
                    selectedActivityName={selectedActivityName}
                    participation={participation}
                    isLoading={participationLoading}
                    onClose={() => setSelectedActivityId('')}
                    onEnrollStudent={handleEnrollStudent}
                    onRemoveParticipant={handleRemoveParticipant}
                />
            )}

            <CreateActivityDialog open={createDialogOpen} onOpenChange={() => { setCreateDialogOpen(false); setEditingActivity(null); }} activity={editingActivity} />
            <EnrollStudentDialog open={enrollDialogOpen} onOpenChange={setEnrollDialogOpen} activityId={selectedActivityId} activityName={selectedActivityName} />

            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete Activity</AlertDialogTitle><AlertDialogDescription>Are you sure you want to delete "{activityToDelete?.activity_name}"? This will also remove all participant enrollments. This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={confirmDeleteActivity} sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}>{deleteActivityMutation.isPending ? 'Deleting...' : 'Delete'}</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={!!participantToRemove} onOpenChange={() => setParticipantToRemove(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Remove Participant</AlertDialogTitle><AlertDialogDescription>Are you sure you want to remove "{participantToRemove?.name}" from this activity?</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={confirmRemoveParticipant} sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}>{unenrollMutation.isPending ? 'Removing...' : 'Remove'}</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Box>
    );
}
