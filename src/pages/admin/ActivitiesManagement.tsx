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
        <div className="space-y-6">
            <PageHeader
                title="Extra-Curricular Activities"
                description="Manage clubs, sports, and student activities"
                action={
                    <Button onClick={() => setCreateDialogOpen(true)}>
                        <AddIcon className="h-4 w-4 mr-2" />
                        Create Activity
                    </Button>
                }
            />

            {/* Stats */}
            <div className="grid gap-4 md:grid-cols-4">
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Total Activities</h3>
                    <p className="text-2xl font-bold mt-2">{stats.total}</p>
                </Card>
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Sports</h3>
                    <p className="text-2xl font-bold mt-2">{stats.sports}</p>
                </Card>
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Clubs</h3>
                    <p className="text-2xl font-bold mt-2">{stats.clubs}</p>
                </Card>
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Total Participants</h3>
                    <p className="text-2xl font-bold mt-2">{stats.totalParticipants}</p>
                </Card>
            </div>

            {/* Activities List */}
            <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">Activities</h2>
                {activitiesLoading ? (
                    <LoadingSpinner />
                ) : activities?.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                        <PeopleIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p className="mb-4">No activities created yet</p>
                        <Button onClick={() => setCreateDialogOpen(true)}>
                            <AddIcon className="h-4 w-4 mr-2" />
                            Create First Activity
                        </Button>
                    </div>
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
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {activities?.map((activity) => (
                                <TableRow
                                    key={activity.id}
                                    className={selectedActivityId === activity.id ? 'bg-muted/50' : ''}
                                >
                                    <TableCell className="font-medium">{activity.activity_name}</TableCell>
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
                                    <TableCell className="text-sm">
                                        {activity.meeting_schedule || 'Not set'}
                                    </TableCell>
                                    <TableCell>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleViewParticipants(activity)}
                                        >
                                            <PeopleIcon className="h-4 w-4 mr-2" />
                                            {activity.participants?.[0]?.count || 0}
                                        </Button>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={activity.is_active ? 'default' : 'secondary'}>
                                            {activity.is_active ? 'Active' : 'Inactive'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon">
                                                    <MoreVertIcon className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem onClick={() => handleViewParticipants(activity)}>
                                                    <PeopleIcon className="h-4 w-4 mr-2" />
                                                    View Participants
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => handleEditActivity(activity)}>
                                                    <EditIcon className="h-4 w-4 mr-2" />
                                                    Edit Activity
                                                </DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem
                                                    className="text-destructive"
                                                    onClick={() => handleDeleteActivity(activity)}
                                                >
                                                    <DeleteIcon className="h-4 w-4 mr-2" />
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
                <Card className="p-6">
                    <div className="flex justify-between items-center mb-4">
                        <div className="flex items-center gap-4">
                            <h2 className="text-lg font-semibold">
                                Participants: {selectedActivity?.activity_name}
                            </h2>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setSelectedActivityId('')}
                            >
                                <CloseIcon className="h-4 w-4" />
                            </Button>
                        </div>
                        <Button onClick={handleEnrollStudent}>
                            <AddIcon className="h-4 w-4 mr-2" />
                            Enroll Student
                        </Button>
                    </div>

                    {participationLoading ? (
                        <LoadingSpinner />
                    ) : participation?.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                            <PeopleIcon className="h-10 w-10 mx-auto mb-2 opacity-50" />
                            <p className="mb-4">No students enrolled yet</p>
                            <Button variant="outline" onClick={handleEnrollStudent}>
                                <AddIcon className="h-4 w-4 mr-2" />
                                Enroll Students
                            </Button>
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Student</TableHead>
                                    <TableHead>Admission Number</TableHead>
                                    <TableHead>Role</TableHead>
                                    <TableHead>Enrolled Date</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {participation?.map((p) => {
                                    const studentName = p.student
                                        ? `${p.student.first_name} ${p.student.last_name}`
                                        : 'Unknown';
                                    return (
                                        <TableRow key={p.id}>
                                            <TableCell className="font-medium">{studentName}</TableCell>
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
                                            <TableCell className="text-right">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleRemoveParticipant(p.id, studentName)}
                                                >
                                                    <DeleteIcon className="h-4 w-4 text-destructive" />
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
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {unenrollMutation.isPending ? 'Removing...' : 'Remove'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
