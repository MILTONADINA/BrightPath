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
    useActivitiesStats,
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
import { ActivityRegisterControls } from './ActivityRegisterControls';
import { ErrorState } from '@/components/shared/ErrorState';
import { toast } from "sonner";

export default function ActivitiesManagementPage() {
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
    const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);
    const [selectedActivityId, setSelectedActivityId] = useState<string>('');
    const [selectedActivityName, setSelectedActivityName] = useState<string>('');
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [activityToDelete, setActivityToDelete] = useState<Activity | null>(null);
    const [participantToRemove, setParticipantToRemove] = useState<{ id: string; name: string } | null>(null);
    const [activityPage, setActivityPage] = useState(1);
    const [activitySearch, setActivitySearch] = useState('');
    const [activityCategory, setActivityCategory] = useState('');
    const [participantPage, setParticipantPage] = useState(1);
    const [participantSearch, setParticipantSearch] = useState('');
    const [participantStatus, setParticipantStatus] = useState('');

    const { data: activitiesPage, isLoading: activitiesLoading, error: activitiesError, refetch: refetchActivities } = useActivities({
        page: activityPage,
        limit: 25,
        search: activitySearch || undefined,
        category: activityCategory || undefined,
    });
    const { data: activitiesStats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useActivitiesStats();
    const { data: participationPageData, isLoading: participationLoading, error: participationError, refetch: refetchParticipation } = useActivityParticipation(
        selectedActivityId || undefined,
        {
            page: participantPage,
            limit: 25,
            search: participantSearch || undefined,
            status: participantStatus || undefined,
        },
    );
    const deleteActivityMutation = useDeleteActivity();
    const unenrollMutation = useUnenrollFromActivity();

    const stats = useMemo(() => {
        if (!activitiesStats) return { total: 0, sports: 0, clubs: 0, totalParticipants: 0 };
        const countFor = (type: string) =>
            activitiesStats.activitiesByType.find((row) => row.activity_type === type)?._count ?? 0;
        return {
            total: activitiesStats.totalActivities,
            sports: countFor('sports'),
            clubs: countFor('club'),
            totalParticipants: activitiesStats.totalParticipation,
        };
    }, [activitiesStats]);

    // INV-TRUTH-001: a rejected activities read is neither zero activities nor
    // zero participants. Render the outage before the KPI and empty-list paths.
    const readError = activitiesError || statsError || participationError;
    if (readError) {
        return <ErrorState error={readError} retry={() => void Promise.all([refetchActivities(), refetchStats(), refetchParticipation()])} />;
    }

    const handleEditActivity = (activity: Activity) => { setEditingActivity(activity); setCreateDialogOpen(true); };
    const handleDeleteActivity = (activity: Activity) => { setActivityToDelete(activity); setDeleteDialogOpen(true); };
    const confirmDeleteActivity = async () => {
      try {
        if (activityToDelete) {
              await deleteActivityMutation.mutateAsync(activityToDelete.id);
              setDeleteDialogOpen(false); setActivityToDelete(null);
              if (selectedActivityId === activityToDelete.id) setSelectedActivityId('');
          }
      } catch {
        // useDeleteActivity onError already toasts the failure; keep the dialog open
      }
    };
    const handleViewParticipants = (activity: Activity) => {
        setSelectedActivityId(activity.id);
        setSelectedActivityName(activity.activity_name);
        setParticipantPage(1);
        setParticipantSearch('');
        setParticipantStatus('');
    };
    const handleEnrollStudent = () => { if (selectedActivityId && selectedActivityName) setEnrollDialogOpen(true); };
    const handleRemoveParticipant = (participantId: string, studentName: string) => { setParticipantToRemove({ id: participantId, name: studentName }); };
    const confirmRemoveParticipant = async () => {
      try {
        if (participantToRemove) { await unenrollMutation.mutateAsync(participantToRemove.id); setParticipantToRemove(null); }
      } catch (error) {
        toast.error(`Could not remove participant: ${error instanceof Error ? error.message : String(error)}`);
      }
    };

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

            <ActivityRegisterControls
                search={activitySearch}
                category={activityCategory}
                meta={activitiesPage?.meta}
                onSearchChange={(value) => { setActivitySearch(value); setActivityPage(1); }}
                onCategoryChange={(value) => { setActivityCategory(value); setActivityPage(1); }}
                onPageChange={setActivityPage}
            />

            <ActivitiesTable
                activities={activitiesPage?.data}
                isLoading={activitiesLoading || statsLoading}
                selectedActivityId={selectedActivityId}
                onCreateClick={() => setCreateDialogOpen(true)}
                onEditActivity={handleEditActivity}
                onDeleteActivity={handleDeleteActivity}
                onViewParticipants={handleViewParticipants}
            />

            {selectedActivityId && (
                <ParticipantsPanel
                    selectedActivityName={selectedActivityName}
                    participation={participationPageData?.data}
                    meta={participationPageData?.meta}
                    search={participantSearch}
                    status={participantStatus}
                    isLoading={participationLoading}
                    onClose={() => setSelectedActivityId('')}
                    onEnrollStudent={handleEnrollStudent}
                    onRemoveParticipant={handleRemoveParticipant}
                    onSearchChange={(value) => { setParticipantSearch(value); setParticipantPage(1); }}
                    onStatusChange={(value) => { setParticipantStatus(value); setParticipantPage(1); }}
                    onPageChange={setParticipantPage}
                />
            )}

            <CreateActivityDialog open={createDialogOpen} onOpenChange={() => { setCreateDialogOpen(false); setEditingActivity(null); }} activity={editingActivity} />
            <EnrollStudentDialog open={enrollDialogOpen} onOpenChange={setEnrollDialogOpen} activityId={selectedActivityId} activityName={selectedActivityName} />

            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete Activity</AlertDialogTitle><AlertDialogDescription>Are you sure you want to delete "{activityToDelete?.activity_name}"? This will also remove all participant enrollments. This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { void confirmDeleteActivity(); /* confirmDeleteActivity catches its own errors */ }} sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}>{deleteActivityMutation.isPending ? 'Deleting...' : 'Delete'}</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={!!participantToRemove} onOpenChange={() => setParticipantToRemove(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Remove Participant</AlertDialogTitle><AlertDialogDescription>Are you sure you want to remove "{participantToRemove?.name}" from this activity?</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { void confirmRemoveParticipant(); /* confirmRemoveParticipant catches its own errors */ }} sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}>{unenrollMutation.isPending ? 'Removing...' : 'Remove'}</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Box>
    );
}
