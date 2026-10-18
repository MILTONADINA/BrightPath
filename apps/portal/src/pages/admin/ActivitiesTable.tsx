/**
 * Activities Table - Table display and participants panel
 * Extracted from ActivitiesManagement.tsx
 */

import AddIcon from "@mui/icons-material/Add";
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

export { ParticipantsPanel } from './ParticipantsPanel';
