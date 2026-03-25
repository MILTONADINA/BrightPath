/**
 * Activities Management Page
 * Complete implementation for managing extra-curricular activities
 */

import { useState, useMemo } from 'react';
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PeopleIcon from "@mui/icons-material/People";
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { CreateActivityDialog } from '@/components/activities/CreateActivityDialog';
import { EnrollStudentDialog } from '@/components/activities/EnrollStudentDialog';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import Box from "@mui/material/Box";

const ACTIVITY_TYPE_LABELS: Record<string, string> = {
    sports: 'Sports',
    club: 'Club',
    academic: 'Academic',
    arts: 'Arts',
    community_service: 'Community Service',
    other: 'Other',
};

export default function ActivitiesManagementPage() {
    // Dialog states
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
    const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);
    const [selectedActivityId, setSelectedActivityId] = useState<string>('');
    const [selectedActivityName, setSelectedActivityName] = useState<string>('');
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [activityToDelete, setActivityToDelete] = useState<Activity | null>(null);
    const [participantToRemove, setParticipantToRemove] = useState<{ id: string; name: string } | null>(null);

    // Data hooks
    const { data: activities, isLoading: activitiesLoading } = useActivities();
    const { data: participation, isLoading: participationLoading } = useActivityParticipation(
        selectedActivityId || undefined
    );
    const deleteActivityMutation = useDeleteActivity();
    const unenrollMutation = useUnenrollFromActivity();

    // Get selected activity details
    const selectedActivity = useMemo(() => {
        return activities?.find((a) => a.id === selectedActivityId);
    }, [activities, selectedActivityId]);

    // Stats
    const stats = useMemo(() => {
        if (!activities) return { total: 0, sports: 0, clubs: 0, totalParticipants: 0 };

        const totalParticipants = activities.reduce((sum, a) => {
            const count = a.participants?.[0]?.count || 0;
            return sum + count;
        }, 0);

        return {
            total: activities.length,
            sports: activities.filter((a) => a.activity_type === 'sports').length,
            clubs: activities.filter((a) => a.activity_type === 'club').length,
            totalParticipants,
        };
    }, [activities]);

    // Handlers
    const handleEditActivity = (activity: Activity) => {
        setEditingActivity(activity);
        setCreateDialogOpen(true);
    };

    const handleDeleteActivity = (activity: Activity) => {
        setActivityToDelete(activity);
        setDeleteDialogOpen(true);
    };

    const confirmDeleteActivity = async () => {
        if (activityToDelete) {
            await deleteActivityMutation.mutateAsync(activityToDelete.id);
            setDeleteDialogOpen(false);
            setActivityToDelete(null);
            // Clear selection if deleted activity was selected
            if (selectedActivityId === activityToDelete.id) {
                setSelectedActivityId('');
            }
        }
    };

    const handleViewParticipants = (activity: Activity) => {
        setSelectedActivityId(activity.id);
        setSelectedActivityName(activity.activity_name);
    };

    const handleEnrollStudent = () => {
        if (selectedActivityId && selectedActivityName) {
            setEnrollDialogOpen(true);
        }
    };

    const handleRemoveParticipant = (participantId: string, studentName: string) => {
        setParticipantToRemove({ id: participantId, name: studentName });
    };

    const confirmRemoveParticipant = async () => {
        if (participantToRemove) {
            await unenrollMutation.mutateAsync(participantToRemove.id);
            setParticipantToRemove(null);
        }
    };

    const handleCloseCreateDialog = () => {
        setCreateDialogOpen(false);
        setEditingActivity(null);
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Extra-Curricular Activities"
                description="Manage clubs, sports, and student activities"
                action={
                    <Button onClick={() => setCreateDialogOpen(true)}>
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Create Activity
                    </Button>
                }
            />

            {/* Stats */}
            <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Activities</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{stats.total}</Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Sports</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{stats.sports}</Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Clubs</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{stats.clubs}</Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Participants</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{stats.totalParticipants}</Box>
                </Card>
            </Box>

            {/* Activities List */}
            <Card sx={{ p: 3 }}>
                <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2 }}>Activities</Box>
                {activitiesLoading ? (
                    <LoadingSpinner />
                ) : activities?.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                        <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                        <Box component="p" sx={{ mb: 2 }}>No activities created yet</Box>
                        <Button onClick={() => setCreateDialogOpen(true)}>
                            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                            Create First Activity
                        </Button>
                    </Box>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Activity Name</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Coordinator</TableHead>
                                <TableHead>Schedule</TableHead>
                                <TableHead>Participants</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {activities?.map((activity) => (
                                <TableRow
                                    key={activity.id}
                                    sx={selectedActivityId === activity.id ? { bgcolor: 'action.hover' } : {}}
                                >
                                    <TableCell sx={{ fontWeight: 500 }}>{activity.activity_name}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline">
                                            {ACTIVITY_TYPE_LABELS[activity.activity_type] || activity.activity_type}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        {activity.coordinator
                                            ? `${activity.coordinator.first_name} ${activity.coordinator.last_name}`
                                            : '-'}
                                    </TableCell>
                                    <TableCell sx={{ fontSize: '0.875rem' }}>
                                        {activity.meeting_schedule || 'Not set'}
                                    </TableCell>
                                    <TableCell>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleViewParticipants(activity)}
                                        >
                                            <PeopleIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                            {activity.participants?.[0]?.count || 0}
                                        </Button>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={activity.is_active ? 'default' : 'secondary'}>
                                            {activity.is_active ? 'Active' : 'Inactive'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell sx={{ textAlign: 'right' }}>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon">
                                                    <MoreVertIcon sx={{ height: 16, width: 16 }} />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem onClick={() => handleViewParticipants(activity)}>
                                                    <PeopleIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                                    View Participants
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => handleEditActivity(activity)}>
                                                    <EditIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                                    Edit Activity
                                                </DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem
                                                    sx={{ color: 'error.main' }}
                                                    onClick={() => handleDeleteActivity(activity)}
                                                >
                                                    <DeleteIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                                    Delete Activity
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </Card>

            {/* Participants Panel */}
            {selectedActivityId && (
                <Card sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
                                Participants: {selectedActivity?.activity_name}
                            </Box>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setSelectedActivityId('')}
                            >
                                <CloseIcon sx={{ height: 16, width: 16 }} />
                            </Button>
                        </Box>
                        <Button onClick={handleEnrollStudent}>
                            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                            Enroll Student
                        </Button>
                    </Box>

                    {participationLoading ? (
                        <LoadingSpinner />
                    ) : participation?.length === 0 ? (
                        <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                            <PeopleIcon sx={{ height: 40, width: 40, mx: 'auto', mb: 1, opacity: 0.5 }} />
                            <Box component="p" sx={{ mb: 2 }}>No students enrolled yet</Box>
                            <Button variant="outline" onClick={handleEnrollStudent}>
                                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                Enroll Students
                            </Button>
                        </Box>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Student</TableHead>
                                    <TableHead>Admission Number</TableHead>
                                    <TableHead>Role</TableHead>
                                    <TableHead>Enrolled Date</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {participation?.map((p) => {
                                    const studentName = p.student
                                        ? `${p.student.first_name} ${p.student.last_name}`
                                        : 'Unknown';
                                    return (
                                        <TableRow key={p.id}>
                                            <TableCell sx={{ fontWeight: 500 }}>{studentName}</TableCell>
                                            <TableCell>{p.student?.admission_number || '-'}</TableCell>
                                            <TableCell>
                                                {p.role ? (
                                                    <Badge variant="outline">{p.role}</Badge>
                                                ) : (
                                                    '-'
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {new Date(p.enrollment_date).toLocaleDateString()}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={p.status === 'active' ? 'default' : 'secondary'}>
                                                    {p.status}
                                                </Badge>
                                            </TableCell>
                                            <TableCell sx={{ textAlign: 'right' }}>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleRemoveParticipant(p.id, studentName)}
                                                >
                                                    <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    )}
                </Card>
            )}

            {/* Create/Edit Activity Dialog */}
            <CreateActivityDialog
                open={createDialogOpen}
                onOpenChange={handleCloseCreateDialog}
                activity={editingActivity}
            />

            {/* Enroll Student Dialog */}
            <EnrollStudentDialog
                open={enrollDialogOpen}
                onOpenChange={setEnrollDialogOpen}
                activityId={selectedActivityId}
                activityName={selectedActivityName}
            />

            {/* Delete Activity Confirmation */}
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Activity</AlertDialogTitle>
                        <AlertDialogDescription>
                            Are you sure you want to delete "{activityToDelete?.activity_name}"? This will also
                            remove all participant enrollments. This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmDeleteActivity}
                            sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
                        >
                            {deleteActivityMutation.isPending ? 'Deleting...' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Remove Participant Confirmation */}
            <AlertDialog
                open={!!participantToRemove}
                onOpenChange={() => setParticipantToRemove(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Remove Participant</AlertDialogTitle>
                        <AlertDialogDescription>
                            Are you sure you want to remove "{participantToRemove?.name}" from this activity?
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmRemoveParticipant}
                            sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
                        >
                            {unenrollMutation.isPending ? 'Removing...' : 'Remove'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Box>
    );
}
