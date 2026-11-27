import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import PeopleIcon from '@mui/icons-material/People';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { NumberedPageMeta, Participant } from '@/hooks/useActivities';
import { formatDbDate } from '@/lib/db-calendar-date';

interface ParticipantsPanelProps {
    selectedActivityName: string;
    participation: Participant[] | undefined;
    meta?: NumberedPageMeta;
    search: string;
    status: string;
    isLoading: boolean;
    onClose: () => void;
    onEnrollStudent: () => void;
    onRemoveParticipant: (id: string, name: string) => void;
    onSearchChange: (value: string) => void;
    onStatusChange: (value: string) => void;
    onPageChange: (page: number) => void;
}

export function ParticipantsPanel({
    selectedActivityName,
    participation,
    meta,
    search = '',
    status = '',
    isLoading,
    onClose,
    onEnrollStudent,
    onRemoveParticipant,
    onSearchChange = () => undefined,
    onStatusChange = () => undefined,
    onPageChange = () => undefined,
}: ParticipantsPanelProps) {
    const page = meta?.page ?? 1;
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

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2, alignItems: 'center' }}>
                <TextField
                    size="small"
                    label="Search participants"
                    value={search}
                    onChange={(event) => onSearchChange(event.target.value)}
                    sx={{ minWidth: 240 }}
                />
                <TextField
                    select
                    size="small"
                    label="Status"
                    value={status}
                    onChange={(event) => onStatusChange(event.target.value)}
                    sx={{ minWidth: 160 }}
                >
                    <MenuItem value="">All statuses</MenuItem>
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="inactive">Inactive</MenuItem>
                </TextField>
                <Typography sx={{ color: 'text.secondary' }}>
                    {meta ? `${meta.total} matching participants` : 'Loading total…'}
                </Typography>
            </Box>

            {isLoading ? (
                <LoadingSpinner />
            ) : participation?.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <PeopleIcon sx={{ height: 40, width: 40, mx: 'auto', mb: 1, opacity: 0.5 }} />
                    <Box component="p" sx={{ mb: 2 }}>No matching participants</Box>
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
                        {participation?.map((participant) => {
                            const studentName = participant.students
                                ? `${participant.students.first_name ?? ''} ${participant.students.last_name ?? ''}`.trim() ||
                                  participant.students.profiles?.full_name ||
                                  'Unknown'
                                : 'Unknown';
                            return (
                                <TableRow key={participant.id}>
                                    <TableCell sx={{ fontWeight: 500 }}>{studentName}</TableCell>
                                    <TableCell>{participant.students?.admission_number || '-'}</TableCell>
                                    <TableCell>{participant.role ? <Badge variant="outline">{participant.role}</Badge> : '-'}</TableCell>
                                    <TableCell>{formatDbDate(participant.joined_date, 'P')}</TableCell>
                                    <TableCell>
                                        <Badge variant={participant.status === 'active' ? 'default' : 'secondary'}>
                                            {participant.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell sx={{ textAlign: 'right' }}>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => onRemoveParticipant(participant.id, studentName)}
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

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
                <Button variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
                    Previous
                </Button>
                <Button variant="outline" disabled={!meta?.hasMore} onClick={() => onPageChange(page + 1)}>
                    Next
                </Button>
            </Box>
        </Card>
    );
}
