/**
 * Activities Table - Table display and participants panel
 * Extracted from ActivitiesManagement.tsx
 */

import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PeopleIcon from "@mui/icons-material/People";
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity } from '@/hooks/useActivities';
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

const ACTIVITY_STATUS_LABELS: Record<Activity['status'], string> = {
    active: 'Active',
    inactive: 'Inactive',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

interface ActivitiesTableProps {
    activities: Activity[] | undefined;
    isLoading: boolean;
    selectedActivityId: string;
    onCreateClick: () => void;
    onEditActivity: (activity: Activity) => void;
    onDeleteActivity: (activity: Activity) => void;
    onViewParticipants: (activity: Activity) => void;
}

export function ActivitiesTable({
    activities,
    isLoading,
    selectedActivityId,
    onCreateClick,
    onEditActivity,
    onDeleteActivity,
    onViewParticipants,
}: ActivitiesTableProps) {
    return (
        <Card sx={{ p: 3 }}>
            <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2 }}>Activities</Box>
            {isLoading ? (
                <LoadingSpinner />
            ) : activities?.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                    <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                    <Box component="p" sx={{ mb: 2 }}>No activities created yet</Box>
                    <Button onClick={onCreateClick}>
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
                                        onClick={() => onViewParticipants(activity)}
                                    >
                                        <PeopleIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                        {activity._count?.activity_participation ?? 0}
                                    </Button>
                                </TableCell>
                                <TableCell>
                                    <Badge variant={activity.status === 'active' ? 'default' : 'secondary'}>
                                        {ACTIVITY_STATUS_LABELS[activity.status] || activity.status}
                                    </Badge>
                                </TableCell>
                                <TableCell sx={{ textAlign: 'right' }}>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" aria-label="More actions">
                                                <MoreVertIcon sx={{ height: 16, width: 16 }} />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem onClick={() => onViewParticipants(activity)}>
                                                <PeopleIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                                View Participants
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => onEditActivity(activity)}>
                                                <EditIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                                Edit Activity
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                sx={{ color: 'error.main' }}
                                                onClick={() => onDeleteActivity(activity)}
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
    );
}

interface ParticipantsPanelProps {
    selectedActivityName: string;
    participation: Array<{
        id: string;
        role?: string;
        enrollment_date: string;
        status: string;
        student?: { first_name?: string; last_name?: string; admission_number?: string } | null;
    }> | undefined;
    isLoading: boolean;
    onClose: () => void;
    onEnrollStudent: () => void;
    onRemoveParticipant: (id: string, name: string) => void;
}

export function ParticipantsPanel({
    selectedActivityName,
    participation,
    isLoading,
    onClose,
    onEnrollStudent,
    onRemoveParticipant,
}: ParticipantsPanelProps) {
    return (
        <Card sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
                        Participants: {selectedActivityName}
                    </Box>
                    <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
                        <CloseIcon sx={{ height: 16, width: 16 }} />
                    </Button>
                </Box>
                <Button onClick={onEnrollStudent}>
                    <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Enroll Student
                </Button>
            </Box>

            {isLoading ? (
                <LoadingSpinner />
            ) : participation?.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <PeopleIcon sx={{ height: 40, width: 40, mx: 'auto', mb: 1, opacity: 0.5 }} />
                    <Box component="p" sx={{ mb: 2 }}>No students enrolled yet</Box>
                    <Button variant="outline" onClick={onEnrollStudent}>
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
                                            onClick={() => onRemoveParticipant(p.id, studentName)}
                                            aria-label={`Remove ${studentName}`}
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
    );
}
